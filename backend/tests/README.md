
## Backend Testing

### Run Tests Using Docker

Make sure Docker containers are running.

Execute the following command:

```bash
docker exec -it fleet-backend python -m pytest /app/tests/test_dispatch.py -v
```

### Expected Result

5 passed

### Test Coverage

1. Geofence Detection
2. Nearest Unit Selection
3. Top 5 Unit Selection
4. Route Geometry Validation
5. Dynamic Search Radius
