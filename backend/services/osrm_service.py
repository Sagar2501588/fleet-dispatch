
import requests
import os

# OSRM_BASE_URL = "http://localhost:5000"
OSRM_BASE_URL = os.getenv(
    "OSRM_BASE_URL",
    "http://localhost:5000"
)


def get_travel_matrix(candidates, destination_lon, destination_lat):
    """
    Get road distance and travel duration
    from candidate units to request location.
    """

    coordinates = [
        f"{unit['longitude']},{unit['latitude']}"
        for unit in candidates
    ]

    destination_index = len(coordinates)

    coordinates.append(
        f"{destination_lon},{destination_lat}"
    )

    coordinate_string = ";".join(coordinates)

    url = f"{OSRM_BASE_URL}/table/v1/driving/{coordinate_string}"

    params = {
        "sources": ";".join(
            str(i) for i in range(destination_index)
        ),
        "destinations": str(destination_index),
        "annotations": "distance,duration"
    }

    response = requests.get(
        url,
        params=params,
        timeout=30
    )

    response.raise_for_status()
    data = response.json()

    if data.get("code") != "Ok":
        raise ValueError(f"OSRM error: {data}")

    results = []

    for index, unit in enumerate(candidates):
        results.append({
            **unit,
            "road_distance_m": data["distances"][index][0],
            "eta_seconds": data["durations"][index][0]
        })

    return results


def get_route_geojson(
    source_lon,
    source_lat,
    destination_lon,
    destination_lat
):
    """
    Get GeoJSON LineString route from OSRM.
    """

    coordinates = (
        f"{source_lon},{source_lat};"
        f"{destination_lon},{destination_lat}"
    )

    url = f"{OSRM_BASE_URL}/route/v1/driving/{coordinates}"

    params = {
        "overview": "full",
        "geometries": "geojson"
    }

    response = requests.get(
        url,
        params=params,
        timeout=30
    )

    response.raise_for_status()
    data = response.json()

    if data.get("code") != "Ok" or not data.get("routes"):
        raise ValueError(f"OSRM route error: {data}")

    return data["routes"][0]["geometry"]
