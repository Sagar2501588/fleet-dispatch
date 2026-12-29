# Fleet Dispatch Dashboard

A GIS-based Fleet Dispatch and Routing System built with React, FastAPI, PostgreSQL/PostGIS, OSRM, and Nominatim.

## 1. Project Overview

Fleet Dispatch Dashboard is a spatial decision-support application designed to identify and rank nearby service units based on geographic proximity and road-network travel time.

The system uses PostGIS for spatial filtering, OSRM for road-network routing, and React with Mapbox for interactive map visualization.

## 2. Key Features

- Interactive GIS dashboard.
- Location search and geocoding using Nominatim.
- Forward and reverse geocoding.
- Spatial filtering using PostGIS.
- GiST spatial indexing.
- Nearest candidate unit identification.
- Road distance and travel-time calculation using OSRM.
- Top-ranked service unit selection.
- Service zone visualization.
- Vector tile API support.

## 3. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React, JavaScript, CSS |
| Map | Mapbox |
| Backend | Python, FastAPI |
| Database | PostgreSQL, PostGIS |
| Spatial Analysis | PostGIS |
| Routing | OSRM |
| Geocoding | Nominatim |
| Containerization | Docker, Docker Compose |

## 4. Project Structure

```text
fleet-dispatch/
├── backend/
│   ├── routes/
│   ├── services/
│   ├── Dockerfile
│   ├── database.py
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   └── Dockerfile
├── database/
│   └── init/
│       └── 01-fleet-dispatch.sql
├── data/
│   └── kolkata.osm.pbf
├── .env.example
├── docker-compose.yml
└── README.md
```

## 5. Prerequisites

- Git
- Docker Desktop
- Docker Compose
- Minimum available system memory sufficient for the database and geocoding import.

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

Update `.env` with your own database credentials and Nominatim password.

Never commit your actual `.env` file.

### Step 3: Start All Services

Run from the project root:

```bash
docker compose up -d --build
```

Docker Compose starts the following services:

- PostgreSQL + PostGIS
- OSRM Routing Engine
- Nominatim Geocoding Service
- FastAPI Backend
- React Frontend

The OSRM graph is generated automatically from `data/kolkata.osm.pbf` during the initial preparation.

Generated OSRM graph files are stored in a Docker volume and are not committed to GitHub.

Nominatim performs its initial OSM database import during startup. Allow this process to complete before testing geocoding.

### Step 4: Verify Services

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

### Step 5: Access the Application

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:8000 |
| Swagger API | http://localhost:8000/docs |
| Nominatim | http://localhost:8081 |
| OSRM | http://localhost:5001 |

## 7. Sample API Requests

### Backend Health Check

```bash
curl http://localhost:8000/health
```

### Database Health Check

```bash
curl http://localhost:8000/db-health
```

### Location Search

```bash
curl "http://localhost:8081/search?q=Kolkata&format=jsonv2"
```

### OSRM Route Request

```bash
curl "http://localhost:5001/route/v1/driving/88.3639,22.5726;88.3700,22.5800?overview=false"
```

### Rank Nearby Units

```bash
curl -X POST "http://localhost:8000/v1/dispatch/rank" \
-H "Content-Type: application/json" \
-d '{"lat":22.5760,"lon":88.3755,"radiusKm":5}'
```

## 8. Spatial Database Design

The project uses PostgreSQL with PostGIS.

Main tables:

- `service_zones`
- `units`
- `service_requests`
- `geocode_cache`

Spatial operations include:

- `ST_DWithin()` for proximity filtering.
- `ST_Contains()` for service zone identification.
- KNN spatial queries for nearest candidate selection.
- GiST indexes for spatial query optimization.

## 9. Routing and Ranking Workflow

1. Receive the service request coordinates.
2. Use PostGIS to identify nearby candidate units.
3. Apply spatial filtering and select candidate units.
4. Send candidate coordinates to the OSRM Table API.
5. Calculate road-network distances and travel times.
6. Rank units by estimated road travel time.
7. Return the top-ranked units and route information.

## 10. Assumptions

- The application uses Kolkata OSM data.
- The OSM road network is used for routing.
- Unit and service request geometries use SRID 4326.
- Search radius is specified in kilometres.
- Road travel time is calculated using the available OSRM road network.
- The routing result depends on the completeness of the OSM road data.
- Each developer provides their own local environment variables.
- Docker volumes retain generated database and routing data between container restarts.

## 11. Limitations and Future Improvements

- Automated test coverage needs to be added and verified.
- Performance benchmarking with larger datasets can be improved.
- Live traffic-aware routing is not currently implemented.
- Production deployment and monitoring can be added.
- Additional routing and geocoding error handling can be implemented.

## 12. Running and Stopping Services

View logs:

```bash
docker compose logs -f
```

Stop containers:

```bash
docker compose down
```

To remove containers and persistent volumes:

```bash
docker compose down -v
```

**Warning:** Removing volumes deletes persistent database and generated service data.

## 13. AI Tools Used

- ChatGPT – Technical guidance, debugging assistance, code explanations, and documentation support.

AI-assisted suggestions were reviewed and integrated into the project development process.

## 14. Data Source and Attribution

Road network data is sourced from OpenStreetMap.

OpenStreetMap data is available under the Open Database License (ODbL).

https://www.openstreetmap.org/copyright

## 15. Author

**Sagar Saha**

GitHub: https://github.com/Sagar2501588

---

Fleet Dispatch Dashboard – GIS-based Spatial Analysis and Intelligent Routing System.