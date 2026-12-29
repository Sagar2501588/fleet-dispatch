
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import text

from database import get_db


router = APIRouter(
    prefix="/v1/map",
    tags=["Map Layers"]
)


# -----------------------------------
# 1. Get GeoJSON Map Layers
# Service Zones + Active Units
# -----------------------------------

@router.get("/layers")
def get_map_layers(
    bbox: str | None = Query(
        default=None,
        description="Bounding box: west,south,east,north"
    ),
    db: Session = Depends(get_db)
):

    params = {}

    bbox_filter = ""

    # -----------------------------------
    # 2. Validate Optional Bounding Box
    # -----------------------------------

    if bbox:

        try:
            coordinates = [float(value.strip()) for value in bbox.split(",")]

            if len(coordinates) != 4:
                raise ValueError

            west, south, east, north = coordinates

            if not (-180 <= west < east <= 180):
                raise ValueError

            if not (-90 <= south < north <= 90):
                raise ValueError

        except ValueError:
            raise HTTPException(
                status_code=400,
                detail="Invalid bbox. Use west,south,east,north"
            )

        bbox_filter = """
            AND ST_Intersects(
                geom,
                ST_MakeEnvelope(
                    :west, :south, :east, :north, 4326
                )
            )
        """

        params = {
            "west": west,
            "south": south,
            "east": east,
            "north": north
        }

    try:

        # -----------------------------------
        # 3. Service Zones GeoJSON
        # -----------------------------------

        zones_sql = f"""
            SELECT COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'type', 'Feature',
                        'geometry', ST_AsGeoJSON(geom, 6, 0)::jsonb,
                        'properties', jsonb_build_object(
                            'id', id,
                            'no', no,
                            'zone_name', zone_name,
                            'city', city,
                            'area_w', area_w
                        )
                    )
                ),
                '[]'::jsonb
            )
            FROM public.service_zones
            WHERE geom IS NOT NULL
            {bbox_filter}
        """

        zones_result = db.execute(
            text(zones_sql),
            params
        ).scalar_one()


        # -----------------------------------
        # 4. Active Units GeoJSON
        # -----------------------------------

        units_sql = f"""
            SELECT COALESCE(
                jsonb_agg(
                    jsonb_build_object(
                        'type', 'Feature',
                        'geometry', ST_AsGeoJSON(geom, 6, 0)::jsonb,
                        'properties', jsonb_build_object(
                            'id', id,
                            'unit_name', unit_name,
                            'vehicle_number', vehicle_number,
                            'vehicle_type', vehicle_type,
                            'status', status,
                            'zone_id', zone_id
                        )
                    )
                ),
                '[]'::jsonb
            )
            FROM public.units
            WHERE status IN ('Available', 'Busy')
            AND geom IS NOT NULL
            {bbox_filter}
        """

        units_result = db.execute(
            text(units_sql),
            params
        ).scalar_one()


        # -----------------------------------
        # 5. Return GeoJSON FeatureCollections
        # -----------------------------------

        return {
            "service_zones": {
                "type": "FeatureCollection",
                "features": zones_result
            },

            "active_units": {
                "type": "FeatureCollection",
                "features": units_result
            }
        }


    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=f"Unable to fetch map layers: {str(e)}"
        )
