
from fastapi import APIRouter, Depends, HTTPException, Path
from fastapi.responses import Response
from sqlalchemy.orm import Session
from sqlalchemy import text

from database import get_db


router = APIRouter(
    prefix="/v1/tiles",
    tags=["Vector Tiles"]
)


# ---------------------------------------
# GET Mapbox Vector Tiles
# Supported layers: service_zones, units
# ---------------------------------------

@router.get("/{layer}/{z}/{x}/{y}.mvt")
def get_vector_tile(
    layer: str,
    z: int = Path(ge=0, le=22),
    x: int = Path(ge=0),
    y: int = Path(ge=0),
    db: Session = Depends(get_db)
):

    # Validate tile coordinates
    tile_limit = 2 ** z

    if x >= tile_limit or y >= tile_limit:
        raise HTTPException(
            status_code=400,
            detail="Invalid tile coordinates"
        )

    # -----------------------------------
    # 1. Service Zones MVT
    # -----------------------------------

    if layer == "service_zones":

        sql = """
            WITH tile AS (
                SELECT ST_TileEnvelope(
                    :z, :x, :y
                ) AS bounds
            ),

            features AS (
                SELECT
                    id,
                    no,
                    zone_name,
                    city,
                    area_w,

                    ST_AsMVTGeom(
                        ST_Transform(sz.geom, 3857),
                        tile.bounds,
                        4096,
                        64,
                        true
                    ) AS geom

                FROM public.service_zones sz
                CROSS JOIN tile

                WHERE sz.geom IS NOT NULL
                AND sz.geom && ST_Transform(
                    tile.bounds, 4326
                )
            )

            SELECT ST_AsMVT(
                features,
                'service_zones',
                4096,
                'geom'
            )
            FROM features
            WHERE geom IS NOT NULL;
        """

    # -----------------------------------
    # 2. Units MVT
    # -----------------------------------

    elif layer == "units":

        sql = """
            WITH tile AS (
                SELECT ST_TileEnvelope(
                    :z, :x, :y
                ) AS bounds
            ),

            features AS (
                SELECT
                    id,
                    unit_name,
                    vehicle_number,
                    vehicle_type,
                    status,
                    zone_id,

                    ST_AsMVTGeom(
                        ST_Transform(u.geom, 3857),
                        tile.bounds,
                        4096,
                        64,
                        true
                    ) AS geom

                FROM public.units u
                CROSS JOIN tile

                WHERE u.geom IS NOT NULL
                AND u.geom && ST_Transform(
                    tile.bounds, 4326
                )
            )

            SELECT ST_AsMVT(
                features,
                'units',
                4096,
                'geom'
            )
            FROM features
            WHERE geom IS NOT NULL;
        """

    else:

        raise HTTPException(
            status_code=404,
            detail="Unknown vector tile layer"
        )

    try:

        result = db.execute(
            text(sql),
            {
                "z": z,
                "x": x,
                "y": y
            }
        ).scalar()

        tile_data = bytes(result) if result else b""

        return Response(
            content=tile_data,
            media_type="application/vnd.mapbox-vector-tile",
            headers={
                "Cache-Control": "public, max-age=60"
            }
        )

    except Exception as e:

        raise HTTPException(
            status_code=500,
            detail=f"Vector tile generation failed: {str(e)}"
        )
