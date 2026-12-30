1. Geometry vs. Geography: In this project, I use geometry(Point, 4326) to store spatial locations because WGS84 is compatible with GeoJSON, OpenStreetMap, and web mapping applications.

For straight-line distance calculations and radius-based filtering, I cast geometries to geography using geom::geography. This allows distance calculations in meters while retaining WGS84 coordinates for storage. 

2. Spatial indexing: The execution plan shows a Bitmap Index Scan on idx_units_geog_gist, confirming that PostgreSQL uses the GiST spatial index for radius-based candidate filtering instead of a sequential scan. A subsequent Bitmap Heap Scan evaluates the remaining conditions, while a separate quicksort operation orders the candidates by distance. The observed execution time was 11.727 ms. 

EXPLAIN (ANALYZE, BUFFERS)
WITH request_location AS (
    SELECT ST_SetSRID(
        ST_MakePoint(88.36, 22.57),
        4326
    ) AS geom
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
    5000
)
ORDER BY u.geom::geography <-> r.geom::geography
LIMIT 10;

3. OSRM vs. Valhalla: OSRM is lightweight and provides fast routing with efficient memory usage, while Valhalla offers flexible costing models and configurable routing options.


 4. Scheduled OSM updates:  My plan is to automatically download the latest Kolkata `.osm.pbf` data from OpenStreetMap every week and use it to rebuild the OSRM routing graph.

The updated data will include newly added roads, one-way changes, and road closures. Instead of directly replacing the active routing graph, I will first build and test the new graph in a separate OSRM instance.

Then, I will run some sample routes to verify that new roads, one-way restrictions, and closed-road information are working correctly.

Once everything is validated, I will use the **Blue-Green Deployment** approach to switch traffic to the new OSRM instance. The old instance will remain available as a backup, allowing me to roll back quickly if any issue occurs.

5. Indian address quality: 
To improve Indian address geocoding accuracy, I would enhance my existing Nominatim-based service with a few techniques.

1. Address Normalization: Clean and standardize user input before searching.
2. Fuzzy Matching: Use PostgreSQL `pg_trgm` to handle spelling mistakes and address variations.
3. Landmark Database: Maintain local data for hospitals, schools, railway stations, and other important places.
4. Result Ranking: Compare multiple Nominatim results using address and location relevance instead of selecting only the first result.
5. Geocoding Cache: Store previously searched addresses and coordinates in PostgreSQL to reduce response time.
6. Data Updates: Regularly update OpenStreetMap data to include new roads and landmarks.

By combining these techniques, I can make my geocoding service more accurate and reliable for Indian addresses. 

6. Scaling to production: If my Service needs to handle 500 dispatch ranking requests per second, I would expect several bottlenecks:

1. Database Load: A high volume of spatial queries could increase PostgreSQL load. I would optimize SQL queries and use proper GiST spatial indexes.

2. Connection Management: Too many database connections could slow down the service. I would use connection pooling.

3. OSRM Performance: Multiple routing requests could increase response time. I would use multiple OSRM instances behind a load balancer.

4. Caching: I would use Redis to cache frequently requested data and reduce repeated database queries.

5. Backend Scaling: I would use asynchronous processing and horizontal scaling of FastAPI instances.

6. Monitoring: I would monitor CPU, memory, database performance, and API response time to identify bottlenecks.