
import json

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, ConfigDict
from sqlalchemy import text
from database import engine

from services.osrm_service import (
    get_travel_matrix,
    get_route_geojson
)

router = APIRouter(
    prefix="/v1/dispatch",
    tags=["Dispatch"]
)


class DispatchRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    request_id: int
    radius_km: float = Field(
        default=5,
        alias="radiusKm",
        gt=0
    )


def parse_geojson(value):
    if value is None:
        return None

    if isinstance(value, str):
        return json.loads(value)

    return value


@router.post("/rank")
def rank_units(request: DispatchRequest):

    try:
        radius_m = request.radius_km * 1000

        # STEP 1: Fetch request, service zone and buffer

        request_query = text("""
            SELECT
                sr.id_0 AS request_id,

                ST_X(sr.geom) AS longitude,
                ST_Y(sr.geom) AS latitude,

                sz.id AS zone_id,
                sz.zone_name AS zone_name,

                ST_AsGeoJSON(sz.geom) AS zone_geometry,

                ST_AsGeoJSON(
                    ST_Buffer(
                        sr.geom::geography,
                        :radius_m
                    )::geometry
                ) AS buffer_geometry

            FROM public.service_requests sr

            LEFT JOIN LATERAL (
                SELECT
                    id,
                    zone_name,
                    geom
                FROM public.service_zones
                WHERE ST_Contains(geom, sr.geom)
                LIMIT 1
            ) sz ON TRUE

            WHERE sr.id_0 = :request_id
        """)

        with engine.connect() as connection:

            request_result = connection.execute(
                request_query,
                {
                    "request_id": request.request_id,
                    "radius_m": radius_m
                }
            ).mappings().first()

            if not request_result:
                raise HTTPException(
                    status_code=404,
                    detail="Service request not found"
                )

            request_lon = float(request_result["longitude"])
            request_lat = float(request_result["latitude"])

            service_zone = {
                "zone_id": request_result["zone_id"],
                "zone_name": request_result["zone_name"],
                "geometry": parse_geojson(
                    request_result["zone_geometry"]
                )
            }

            buffer_geometry = parse_geojson(
                request_result["buffer_geometry"]
            )

            # STEP 2: PostGIS candidate selection
            # Maximum 10 Available units within radius

            candidates_query = text("""
                WITH request_location AS (
                    SELECT geom
                    FROM public.service_requests
                    WHERE id_0 = :request_id
                )

                SELECT
                    u.id,
                    u.unit_name,
                    u.vehicle_number,
                    u.vehicle_type,
                    u.status,
                    u.zone_id,

                    ST_X(u.geom) AS longitude,
                    ST_Y(u.geom) AS latitude,

                    ROUND(
                        ST_Distance(
                            u.geom::geography,
                            r.geom::geography
                        )::numeric,
                        2
                    ) AS straight_distance_m

                FROM public.units u

                CROSS JOIN request_location r

                WHERE u.status = 'Available'

                AND ST_DWithin(
                    u.geom::geography,
                    r.geom::geography,
                    :radius_m
                )

                ORDER BY u.geom <-> r.geom

                LIMIT 10
            """)

            result = connection.execute(
                candidates_query,
                {
                    "request_id": request.request_id,
                    "radius_m": radius_m
                }
            )

            candidates = [
                dict(row)
                for row in result.mappings()
            ][:10]

        # STEP 3: Prepare PostGIS candidates

        candidate_data = []

        for index, unit in enumerate(candidates, start=1):

            candidate_data.append({
                "id": unit["id"],
                "unit_name": unit["unit_name"],
                "vehicle_number": unit["vehicle_number"],
                "vehicle_type": unit["vehicle_type"],
                "status": unit["status"],
                "zone_id": unit["zone_id"],
                "longitude": float(unit["longitude"]),
                "latitude": float(unit["latitude"]),
                "straight_distance_m": float(
                    unit["straight_distance_m"]
                ),
                "candidate_rank": index
            })

        # Common response information

        common_response = {
            "status": "success",
            "request_id": request.request_id,

            "request_location": {
                "lat": request_lat,
                "lon": request_lon
            },

            "radius_km": request.radius_km,

            "service_zone": service_zone,

            "buffer_geometry": buffer_geometry
        }

        # STEP 4: Handle no candidates

        if not candidates:
            return {
                **common_response,
                "message": (
                    "No available units found within the given radius"
                ),
                "total_candidates": 0,
                "total_ranked": 0,
                "candidates": [],
                "ranked_units": [],
                "route": None
            }

        # STEP 5: OSRM road distance and ETA

        routed_units = get_travel_matrix(
            candidates,
            request_lon,
            request_lat
        )

        if not routed_units:
            raise HTTPException(
                status_code=502,
                detail="OSRM could not calculate routes"
            )

        # STEP 6: Rank by shortest road ETA

        ranked_units = sorted(
            routed_units,
            key=lambda unit: unit["eta_seconds"]
        )[:5]

        # STEP 7: Best unit route

        best_unit = ranked_units[0]

        route = get_route_geojson(
            best_unit["longitude"],
            best_unit["latitude"],
            request_lon,
            request_lat
        )

        # STEP 8: Prepare ranked units

        for rank, unit in enumerate(ranked_units, start=1):

            unit["rank"] = rank

            unit["longitude"] = float(unit["longitude"])
            unit["latitude"] = float(unit["latitude"])

            unit["straight_distance_m"] = float(
                unit["straight_distance_m"]
            )

            unit["road_distance_m"] = round(
                float(unit["road_distance_m"]), 2
            )

            unit["eta_seconds"] = round(
                float(unit["eta_seconds"]), 2
            )

            unit["eta_minutes"] = round(
                unit["eta_seconds"] / 60, 2
            )

        # STEP 9: Final response

        return {
            **common_response,

            "total_candidates": len(candidate_data),
            "total_ranked": len(ranked_units),

            "candidates": candidate_data,

            "ranked_units": ranked_units,

            "route": {
                "type": "Feature",
                "geometry": route,
                "properties": {
                    "unit_id": best_unit["id"],
                    "unit_name": best_unit["unit_name"],
                    "rank": 1
                }
            }
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )


@router.get("/requests")
def get_service_requests():

    query = text("""
        SELECT
            id_0 AS request_id,
            customer_name,
            request_status,
            ST_X(geom) AS longitude,
            ST_Y(geom) AS latitude,
            created_at

        FROM public.service_requests

        WHERE geom IS NOT NULL

        ORDER BY id_0 ASC
    """)

    try:
        with engine.connect() as connection:

            result = connection.execute(query)

            requests = [
                dict(row)
                for row in result.mappings()
            ]

        return {
            "status": "success",
            "total_requests": len(requests),
            "requests": requests
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
