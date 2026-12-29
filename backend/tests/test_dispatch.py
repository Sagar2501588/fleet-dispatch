
from fastapi.testclient import TestClient
from main import app
from routes import dispatch

client = TestClient(app)


# Test 1: Geofence Detection
def test_geofence_detection(monkeypatch):

    # Mock OSRM Table API response
    monkeypatch.setattr(
        dispatch,
        "get_travel_matrix",
        lambda candidates, lon, lat: [
            {
                **candidates[0],
                "road_distance_m": 1500,
                "eta_seconds": 300
            }
        ] if candidates else []
    )

    # Mock OSRM Route API response
    monkeypatch.setattr(
        dispatch,
        "get_route_geojson",
        lambda *args: {
            "type": "LineString",
            "coordinates": [
                [88.36, 22.57],
                [88.37, 22.58]
            ]
        }
    )

    response = client.post(
        "/v1/dispatch/rank",
        json={
            "request_id": 1,
            "radiusKm": 5
        }
    )

    assert response.status_code == 200

    data = response.json()

    assert data["service_zone"] is not None
    assert data["service_zone"]["zone_id"] is not None
    assert data["service_zone"]["geometry"] is not None


# Test 2: Nearest Unit Selection
def test_nearest_unit_selection(monkeypatch):

    # Mock OSRM travel matrix
    def mock_travel_matrix(candidates, lon, lat):

        results = []

        for index, candidate in enumerate(candidates):

            results.append({
                **candidate,
                "road_distance_m": 1000 + (index * 500),
                "eta_seconds": 300 + (index * 100)
            })

        return results

    monkeypatch.setattr(
        dispatch,
        "get_travel_matrix",
        mock_travel_matrix
    )

    # Mock OSRM route response
    monkeypatch.setattr(
        dispatch,
        "get_route_geojson",
        lambda *args: {
            "type": "LineString",
            "coordinates": [
                [88.36, 22.57],
                [88.37, 22.58]
            ]
        }
    )

    response = client.post(
        "/v1/dispatch/rank",
        json={
            "request_id": 1,
            "radiusKm": 5
        }
    )

    assert response.status_code == 200

    data = response.json()
    print(data)
    print("Response Keys:", data.keys())
    print("Best Route:", data.get("best_route"))

    assert len(data["ranked_units"]) > 0

    etas = [
        unit["eta_seconds"]
        for unit in data["ranked_units"]
    ]

    assert etas == sorted(etas)



# Test 3: Top 5 Unit Selection
def test_top_5_unit_selection(monkeypatch):

    def mock_travel_matrix(candidates, lon, lat):

        results = []

        for index, candidate in enumerate(candidates):

            results.append({
                **candidate,
                "road_distance_m": 1000 + (index * 500),
                "eta_seconds": 300 + (index * 100)
            })

        return results

    monkeypatch.setattr(
        dispatch,
        "get_travel_matrix",
        mock_travel_matrix
    )

    monkeypatch.setattr(
        dispatch,
        "get_route_geojson",
        lambda *args: {
            "type": "LineString",
            "coordinates": [
                [88.36, 22.57],
                [88.37, 22.58]
            ]
        }
    )

    response = client.post(
        "/v1/dispatch/rank",
        json={
            "request_id": 1,
            "radiusKm": 5
        }
    )

    assert response.status_code == 200

    data = response.json()

    ranked_units = data["ranked_units"]

    assert len(ranked_units) <= 5

    etas = [
        unit["eta_seconds"]
        for unit in ranked_units
    ]

    assert etas == sorted(etas)


# Test 4: Route Geometry Validation
def test_route_geometry_validation(monkeypatch):

    monkeypatch.setattr(
        dispatch,
        "get_travel_matrix",
        lambda candidates, lon, lat: [
            {
                **candidate,
                "road_distance_m": 1500,
                "eta_seconds": 300
            }
            for candidate in candidates
        ]
    )

    monkeypatch.setattr(
        dispatch,
        "get_route_geojson",
        lambda *args: {
            "type": "LineString",
            "coordinates": [
                [88.36, 22.57],
                [88.37, 22.58]
            ]
        }
    )

    response = client.post(
        "/v1/dispatch/rank",
        json={
            "request_id": 1,
            "radiusKm": 5
        }
    )

    assert response.status_code == 200

    data = response.json()

    route = data["route"]

    assert route is not None
    assert route["type"] == "Feature"
    assert route["geometry"]["type"] == "LineString"
    assert len(route["geometry"]["coordinates"]) >= 2
    assert route["properties"]["unit_id"] is not None
    assert route["properties"]["rank"] == 1


# Test 5: Dynamic Search Radius Validation
def test_dynamic_radius_selection(monkeypatch):

    # Mock OSRM response
    monkeypatch.setattr(
        dispatch,
        "get_travel_matrix",
        lambda candidates, lon, lat: [
            {
                **candidate,
                "road_distance_m": 1500,
                "eta_seconds": 300
            }
            for candidate in candidates
        ]
    )

    monkeypatch.setattr(
        dispatch,
        "get_route_geojson",
        lambda *args: {
            "type": "LineString",
            "coordinates": [
                [88.36, 22.57],
                [88.37, 22.58]
            ]
        }
    )

    # Small radius: 0.1 km
    small_response = client.post(
        "/v1/dispatch/rank",
        json={
            "request_id": 1,
            "radiusKm": 0.1
        }
    )

    # Large radius: 5 km
    large_response = client.post(
        "/v1/dispatch/rank",
        json={
            "request_id": 1,
            "radiusKm": 5
        }
    )

    assert small_response.status_code == 200
    assert large_response.status_code == 200

    small_data = small_response.json()
    large_data = large_response.json()

    assert small_data["radius_km"] == 0.1
    assert large_data["radius_km"] == 5.0

    assert (
        small_data["total_candidates"]
        <= large_data["total_candidates"]
    )
