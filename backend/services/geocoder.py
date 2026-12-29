import httpx
import json
import os

from datetime import datetime, timedelta
from sqlalchemy import text

from database import SessionLocal


# NOMINATIM_URL = "http://localhost:8080"
NOMINATIM_URL = os.getenv(
    "NOMINATIM_URL",
    "http://localhost:8080"
)

HEADERS = {
    "User-Agent": "FleetDispatch/1.0 (Geocoding Service)"
}

CACHE_DAYS = 30


def get_cached_result(query_type, query_key):

    db = SessionLocal()

    try:
        result = db.execute(
            text("""
                SELECT response_json
                FROM public.geocode_cache
                WHERE query_type = :query_type
                  AND query_key = :query_key
                  AND expires_at > CURRENT_TIMESTAMP
            """),
            {
                "query_type": query_type,
                "query_key": query_key
            }
        ).scalar()

        return result

    finally:
        db.close()


def save_cache(query_type, query_key, response):

    db = SessionLocal()

    try:
        db.execute(
            text("""
                INSERT INTO public.geocode_cache
                (
                    query_type,
                    query_key,
                    response_json,
                    expires_at
                )
                VALUES
                (
                    :query_type,
                    :query_key,
                    CAST(:response_json AS JSONB),
                    :expires_at
                )
                ON CONFLICT (query_key)
                DO UPDATE SET
                    query_type = EXCLUDED.query_type,
                    response_json = EXCLUDED.response_json,
                    created_at = CURRENT_TIMESTAMP,
                    expires_at = EXCLUDED.expires_at
            """),
            {
                "query_type": query_type,
                "query_key": query_key,
                "response_json": json.dumps(
                    response,
                    ensure_ascii=False
                ),
                "expires_at": datetime.utcnow()
                + timedelta(days=CACHE_DAYS)
            }
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


async def search_location(query: str):

    normalized_query = " ".join(query.strip().lower().split())
    cache_key = f"forward:{normalized_query}"

    cached = get_cached_result(
        "forward",
        cache_key
    )

    if cached is not None:
        print("Geocoding Cache HIT:", cache_key)
        return cached

    print("Geocoding Cache MISS:", cache_key)

    async with httpx.AsyncClient(
        timeout=20.0,
        headers=HEADERS
    ) as client:

        response = await client.get(
            f"{NOMINATIM_URL}/search",
            params={
                "q": query,
                "format": "jsonv2",
                "limit": 5,
                "addressdetails": 1
            }
        )

        response.raise_for_status()

        data = response.json()

    save_cache(
        "forward",
        cache_key,
        data
    )

    return data


async def reverse_location(lat: float, lon: float):

    cache_key = f"reverse:{lat:.6f}:{lon:.6f}"

    cached = get_cached_result(
        "reverse",
        cache_key
    )

    if cached is not None:
        print("Geocoding Cache HIT:", cache_key)
        return cached

    print("Geocoding Cache MISS:", cache_key)

    async with httpx.AsyncClient(
        timeout=20.0,
        headers=HEADERS
    ) as client:

        response = await client.get(
            f"{NOMINATIM_URL}/reverse",
            params={
                "lat": lat,
                "lon": lon,
                "format": "jsonv2",
                "addressdetails": 1
            }
        )

        response.raise_for_status()

        data = response.json()

    save_cache(
        "reverse",
        cache_key,
        data
    )

    return data