
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from database import engine
from routes.dispatch import router as dispatch_router
from routes.geocode import router as geocode_router
from slowapi.errors import RateLimitExceeded
from slowapi import _rate_limit_exceeded_handler
from services.rate_limiter import limiter
from routes.map import router as map_router
from routes.tiles import router as tiles_router

app = FastAPI(
    title="Fleet Dispatch API",
    description="GIS-based Fleet Dispatch and Routing Service",
    version="1.0.0"
)
app.include_router(map_router)
app.state.limiter = limiter

app.add_exception_handler(
    RateLimitExceeded,
    _rate_limit_exceeded_handler
)

app.include_router(dispatch_router)
app.include_router(geocode_router)
app.include_router(tiles_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def home():
    return {
        "message": "Fleet Dispatch API is running",
        "status": "success"
    }

@app.get("/health")
def health_check():
    return {"status": "healthy"}

@app.get("/db-health")
def database_health():
    try:
        with engine.connect() as connection:
            result = connection.execute(
                text("SELECT PostGIS_Full_Version()")
            )
            postgis_version = result.scalar()

        return {
            "status": "connected",
            "database": "hospital_finder",
            "postgis": postgis_version
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
