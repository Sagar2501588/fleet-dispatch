# Fleet Dispatch Dashboard

A GIS-Based Fleet Dispatch, Spatial Analysis and Routing System built with React, FastAPI, PostgreSQL/PostGIS, OSRM and Nominatim.

## 1. Project Overview

Fleet Dispatch Dashboard is a GIS-based spatial decision-support application designed to identify and rank nearby available service units based on geographic proximity and road-network travel time.

The system integrates PostgreSQL/PostGIS for spatial data management and analysis, OSRM for road-network routing, Nominatim for geocoding, and React with Mapbox for interactive map visualization.

The application allows users to select a service request, define a custom search radius, identify nearby available units and visualize the top-ranked units with their corresponding route.

## 2. Key Features

- Interactive GIS dashboard using React and Mapbox.
- Address and landmark search using Nominatim.
- Forward and reverse geocoding.
- Coordinate-based dispatch requests.
- User-defined dynamic search radius.
- Spatial filtering using PostgreSQL/PostGIS.
- GiST spatial indexing and KNN queries.
- Service zone detection using ST_Contains().
- Nearest available unit identification.
- Road distance and travel-time calculation using OSRM.
- Top 5 service unit ranking based on estimated travel time.
- GeoJSON route generation and visualization.
- Service zone and search buffer visualization.
- Geocoding result caching using PostgreSQL.
- API rate limiting using SlowAPI.
- Docker-based application deployment.
- Automated backend testing using Pytest.

## 3. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, JavaScript, CSS |
| Interactive Map | Mapbox GL JS |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| Spatial Database | PostGIS |
| Spatial Indexing | GiST |
| Spatial Analysis | PostGIS |
| Routing Engine | OSRM |
| Geocoding | Nominatim |
| Caching | PostgreSQL |
| Rate Limiting | SlowAPI |
| API Testing | Pytest, FastAPI TestClient |
| Containerization | Docker, Docker Compose |
| Road Network Data | OpenStreetMap (.osm.pbf) |

## 4. Project Structure

```text
fleet-dispatch/
│
├── backend/
│   ├── routes/
│   │   ├── dispatch.py
│   │   ├── geocode.py
│   │   ├── map.py
│   │   └── tiles.py
│   │
│   ├── services/
│   │   ├── osrm_service.py
│   │   ├── geocoder.py
│   │   └── rate_limiter.py
│   │
│   ├── tests/
│   │   ├── __init__.py
│   │   └── test_dispatch.py
│   │
│   ├── Dockerfile
│   ├── database.py
│   ├── main.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── App.jsx
│   │   └── App.css
│   └── Dockerfile
│
├── database/
│   └── init/
│       └── 01-fleet-dispatch.sql
│
├── data/
│   └── kolkata.osm.pbf
│
├── .env.example
├── .dockerignore
├── docker-compose.yml
└── README.md
```

## 5. Prerequisites

- Git
- Docker Desktop
- Docker Compose
- Sufficient system memory and storage for PostgreSQL, PostGIS and Nominatim data import.
- Mapbox access token.

## 6. Setup Instructions

### Step 1: Clone the Repository

```bash
git clone https://github.com/Sagar2501588/fleet-dispatch.git
cd fleet-dispatch
```

### Step 2: Configure Environment Variables

Create a local environment file:

```powershell
Copy-Item .env.example .env
```

Update `.env` with your own configuration, including:

- Database credentials
- PostgreSQL connection settings
- Nominatim password
- Mapbox access token

Never commit your actual `.env` file or expose API credentials.

### Step 3: Start All Services

Run from the project root:

```bash
docker compose up -d --build
```

Docker Compose starts the following services:

- PostgreSQL with PostGIS
- OSRM Routing Engine
- Nominatim Geocoding Service
- FastAPI Backend
- React Frontend

### Step 4: OSM Data Preparation

The required Kolkata OpenStreetMap dataset is included in the project's `data/` directory:

```text
data/kolkata.osm.pbf
```

This `.osm.pbf` file is used as the source OpenStreetMap dataset for the OSRM routing engine and the Nominatim geocoding database.

OSRM processes the OSM data to generate its routing graph.

Generated OSRM graph files are stored in Docker volumes and are not committed to GitHub.

Nominatim performs its initial OSM database import during startup. Wait for the import to complete before using geocoding functionality.

### Step 5: Verify Services

Check running containers:

```bash
docker compose ps
```

Check backend health:

```bash
curl http://localhost:8000/health
```

Check database connectivity:

```bash
curl http://localhost:8000/db-health
```

Expected backend health response:

```json
{
  "status": "healthy"
}
```

### Step 6: Access the Application

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:8000 |
| Swagger API | http://localhost:8000/docs |
| Nominatim | http://localhost:8081 |
| OSRM | http://localhost:5001 |

## 7. API Endpoints and Sample Requests

### 7.1 Backend Health Check

```bash
curl http://localhost:8000/health
```

### 7.2 Database Health Check

```bash
curl http://localhost:8000/db-health
```

### 7.3 Location Search – Nominatim

**Forward Geocoding**

Converts an address or landmark into geographic coordinates.

```bash
curl "http://localhost:8081/search?q=Kolkata&format=jsonv2"
```

**Reverse Geocoding**

Converts latitude and longitude into a readable address.

```bash
curl "http://localhost:8081/reverse?lat=22.5726&lon=88.3639&format=jsonv2"
```

The FastAPI geocoding endpoint also supports address-based and coordinate-based requests through the backend geocoding adapter.

### 7.4 OSRM Route Request

OSRM Route API calculates a road-network route between two geographic locations and returns route distance, estimated duration and route geometry.

```bash
curl "http://localhost:5001/route/v1/driving/88.3639,22.5726;88.3700,22.5800?overview=full&geometries=geojson"
```

### 7.5 Coordinate-Based Dispatch Request

**Endpoint:**

```text
POST /v1/dispatch/rank
```

**Sample JSON Request:**

```json
{
  "lat": 22.5760,
  "lon": 88.3755,
  "radiusKm": 5
}
```

The API accepts:

- `lat`: Request latitude.
- `lon`: Request longitude.
- `radiusKm`: User-defined search radius in kilometres.

The API identifies the service zone, filters available units, calculates road-network distances and ETAs, and returns the top-ranked units with route geometry.

The dispatch endpoint uses coordinates directly rather than requiring a service request ID.

In the frontend, the selected service request's latitude and longitude are retrieved from the `service_requests` table and sent to the dispatch API.

## 8. Spatial Database Design and Geocoding Cache

The project uses PostgreSQL with PostGIS for spatial data management, spatial queries and geocoding cache storage.

### Main Database Tables

| Table | Purpose |
|---|---|
| `service_zones` | Stores service zone polygon geometries and related information. |
| `units` | Stores service unit details, availability and geographic locations. |
| `service_requests` | Stores service request information and geographic coordinates. |
| `geocode_cache` | Stores previously retrieved geocoding results to reduce repeated requests to Nominatim. |

### 8.1 GiST Spatial Indexing

GiST (Generalized Search Tree) spatial indexes are used to improve spatial query performance on geometry columns.

Example index creation:

```sql
CREATE INDEX idx_service_zones_geom
ON public.service_zones
USING GIST (geom);

CREATE INDEX idx_units_geom
ON public.units
USING GIST (geom);

CREATE INDEX idx_service_requests_geom
ON public.service_requests
USING GIST (geom);
```

These indexes help PostgreSQL/PostGIS efficiently identify spatial features during spatial filtering and query execution.

### 8.2 ST_DWithin() and KNN (`<->`)

**ST_DWithin()**

Identifies available units within a user-defined search radius.

**KNN (`<->`)**

Uses the nearest-neighbour distance operator to order candidate geometries by spatial proximity.

Example:

```sql
SELECT
    unit_id,
    geom
FROM public.units
WHERE ST_DWithin(
    geom,
    ST_SetSRID(
        ST_MakePoint(88.3755, 22.5760),
        4326
    ),
    0.05
)
ORDER BY
    geom <-> ST_SetSRID(
        ST_MakePoint(88.3755, 22.5760),
        4326
    )
LIMIT 10;
```

This example demonstrates spatial filtering and KNN ordering. The radius value shown is in coordinate units for SRID 4326, not kilometres. For accurate metre-based radius filtering, use an appropriate projected CRS or geography-based distance calculation.

The application uses spatial candidate filtering before sending candidate locations to OSRM for road-network distance and ETA calculations.

### 8.3 ST_Contains() – Service Zone Detection

`ST_Contains()` determines which service zone polygon contains the selected request location.

Example:

```sql
SELECT zone_id, zone_name
FROM public.service_zones
WHERE ST_Contains(
    geom,
    ST_SetSRID(
        ST_MakePoint(88.3755, 22.5760),
        4326
    )
);
```

This identifies the service zone associated with the selected request coordinates.

### 8.4 Accurate SRID Handling

The project uses SRID 4326 (WGS 84) for geographic coordinates.

- Longitude is supplied as the X coordinate.
- Latitude is supplied as the Y coordinate.
- `ST_SetSRID()` assigns the spatial reference identifier; it does not transform coordinates.
- `ST_Transform()` converts geometry coordinates from one coordinate reference system to another.
- Geography-based distance calculations or an appropriate projected CRS should be used when accurate distance measurements in metres are required.

Example:

```sql
SELECT ST_Transform(
    geom,
    32645
)
FROM public.units;
```

The target SRID should be selected according to the geographic area and coordinate system requirements.

### 8.5 EXPLAIN ANALYZE – Query Performance Verification

`EXPLAIN ANALYZE` is used to inspect actual query execution and verify whether spatial indexes are being utilized.

Example:

```sql
EXPLAIN (ANALYZE, BUFFERS)
SELECT unit_id
FROM public.units
WHERE ST_DWithin(
    geom,
    ST_SetSRID(
        ST_MakePoint(88.3755, 22.5760),
        4326
    ),
    0.05
);
```

The execution plan can be examined for:

- Index Scan or Bitmap Index Scan.
- GiST index usage.
- Actual execution time.
- Rows returned and rows filtered.
- Shared buffer activity.

An execution plan showing the relevant GiST index being used provides evidence of spatial index utilization.

**Note:** Actual `EXPLAIN ANALYZE` output should be captured from the configured database to demonstrate index usage and query performance. The example query alone is not proof of index utilization.

### 8.6 Geocoding Cache – `geocode_cache`

The `geocode_cache` table stores previously retrieved geocoding results.

When a user searches for an address or landmark:

1. The backend checks whether the requested location already exists in the cache.
2. If a matching result exists, the cached result is returned.
3. If no matching result exists, the backend sends a request to the Nominatim geocoding service.
4. The returned location information is stored in the cache.
5. The result is returned to the frontend.

This reduces repeated geocoding requests and improves response efficiency for previously searched locations.

### 8.7 Rate Limiting

Rate limiting is implemented in the FastAPI backend using SlowAPI.

The geocoding endpoint is configured with a limit of **1 request per minute per IP address**.

When a client exceeds the configured request limit, the API returns HTTP `429 Too Many Requests`.

This helps control excessive requests and protects the geocoding service from unnecessary load.

## 9. Routing and Ranking Workflow

1. Select a service request from the dashboard.
2. Retrieve its latitude and longitude from the `service_requests` table.
3. Send the selected coordinates and user-defined search radius to the FastAPI dispatch endpoint.
4. Use PostGIS to identify the matching service zone.
5. Apply spatial filtering using `ST_DWithin()` and KNN to identify nearby available units.
6. Select up to 10 candidate units.
7. Send candidate coordinates to the OSRM Table API.
8. Calculate road-network distances and estimated travel times.
9. Rank candidate units by shortest estimated road travel time.
10. Return the top 5 ranked units.
11. Generate route geometry for the best-ranked unit using the OSRM Route API.
12. Visualize the request location, service zone, search buffer, candidate units, ranked units and route on the interactive dashboard.

## 10. Automated Backend Testing

The backend uses Pytest and FastAPI TestClient for automated API testing.

### Test Cases Implemented

| No. | Test Case | Description |
|---|---|---|
| 1 | Geofence Detection | Validates service zone identification. |
| 2 | Nearest Unit Selection | Checks nearest unit selection and ETA ranking. |
| 3 | Top 5 Unit Selection | Verifies maximum five ranked units. |
| 4 | Route Geometry Validation | Validates GeoJSON LineString route geometry. |
| 5 | Dynamic Radius Selection | Checks candidate selection with different search radii. |

### Running Tests Using Docker

Make sure the backend container is running.

Execute:

```bash
docker exec -it fleet-backend python -m pytest /app/tests/test_dispatch.py -v
```

### Verified Test Result

```text
5 passed
```

All five implemented backend tests have been successfully executed inside the Docker container.

Note: OSRM responses are mocked during these automated dispatch tests. The database and PostGIS spatial queries are exercised against the configured database.

## 11. Geocoding Cache and Rate Limit Verification

### Cache Verification

The `geocode_cache` table can be checked using the following SQL queries.

**Check table structure:**

```sql
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'geocode_cache';
```

**Check cached records:**

```sql
SELECT *
FROM public.geocode_cache
LIMIT 10;
```

**Count cached records:**

```sql
SELECT COUNT(*)
FROM public.geocode_cache;
```

To verify caching, search for the same address twice. Check whether the first request stores a result and whether the subsequent request retrieves the existing cached result instead of making another Nominatim request.

### Rate Limit Verification

The geocoding endpoint can be tested by sending multiple requests from the same IP address within one minute.

For the current configuration:

- One request per minute is allowed per IP address.
- Requests exceeding the configured limit should receive HTTP `429 Too Many Requests`.

Rate-limit behaviour can be verified using PowerShell or an API testing tool such as Postman.

## 12. Completed and Incomplete Work

### Completed Work

- PostgreSQL/PostGIS database setup.
- Spatial database table design and GiST indexing.
- Spatial filtering and service zone detection.
- Kolkata OSM data integration.
- OSRM routing engine setup.
- Nominatim forward and reverse geocoding.
- Geocoding cache and rate limiting.
- Coordinate-based dispatch API.
- Dynamic search radius and candidate selection.
- OSRM-based road distance and ETA calculation.
- Top 5 unit ranking and GeoJSON route generation.
- React and Mapbox frontend integration.
- Docker-based application setup.
- Five automated backend tests.

### Incomplete Work – Part B

**Live Location Update and Geofence Transition:** This part has not been completed and remains pending for future development.

## 13. Running and Stopping Services

View container logs:

```bash
docker compose logs -f
```

Stop services:

```bash
docker compose down
```

Stop services and remove persistent volumes:

```bash
docker compose down -v
```

**Warning:** Removing volumes deletes persistent database, geocoding and generated routing data.