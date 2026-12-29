
from fastapi import APIRouter, HTTPException, Query, Request
from services.geocoder import search_location, reverse_location
from services.rate_limiter import limiter
import httpx

router = APIRouter(
    prefix="/v1/geocode",
    tags=["Geocoding"]
)


@router.get("")
@limiter.limit("10/minute")
async def geocode(
    request: Request,
    q: str | None = Query(default=None),
    lat: float | None = Query(default=None),
    lon: float | None = Query(default=None)
):

    # Forward Geocoding
    if q:
        try:
            results = await search_location(q)

            if not results:
                raise HTTPException(
                    status_code=404,
                    detail="Location not found"
                )

            return {
                "type": "forward",
                "query": q,
                "results": [
                    {
                        "place_id": item.get("place_id"),
                        "address": item.get("display_name"),
                        "lat": float(item["lat"]),
                        "lon": float(item["lon"]),
                        "bounding_box": item.get("boundingbox"),
                        "category": item.get("category"),
                        "type_name": item.get("type")
                    }
                    for item in results
                ]
            }

        except httpx.HTTPError as e:
            raise HTTPException(
                status_code=502,
                detail=f"Nominatim error: {str(e)}"
            )

    # Reverse Geocoding
    if lat is not None and lon is not None:

        if not -90 <= lat <= 90 or not -180 <= lon <= 180:
            raise HTTPException(
                status_code=400,
                detail="Invalid latitude or longitude"
            )

        try:
            result = await reverse_location(lat, lon)

            if not result or not result.get("display_name"):
                raise HTTPException(
                    status_code=404,
                    detail="Address not found"
                )

            return {
                "type": "reverse",
                "lat": lat,
                "lon": lon,
                "address": result.get("display_name"),
                "address_details": result.get("address"),
                "bounding_box": result.get("boundingbox")
            }

        except httpx.HTTPError as e:
            raise HTTPException(
                status_code=502,
                detail=f"Nominatim error: {str(e)}"
            )

    raise HTTPException(
        status_code=400,
        detail="Provide either q or both lat and lon"
    )
