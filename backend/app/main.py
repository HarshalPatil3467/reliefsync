import asyncio
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api.routes import router as ai_router
from app.api.operational_routes import router as operational_router
from app.database.connection import setup_indexes
from app.services.ingestion_worker import start_periodic_ingestion_worker


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        setup_indexes()
    except Exception as e:
        print(f"[STARTUP] MongoDB index setup error: {e}")

    # Background 733-district Open-Meteo scraper disabled so API requests never stall
    yield


app = FastAPI(
    title="ReliefSync API",
    version="1.0.0",
    description=(
        "AI-powered disaster response "
        "and resource coordination API"
    ),
    lifespan=lifespan,
)


# ==========================================================
# CORS
# ==========================================================

app.add_middleware(
    GZipMiddleware,
    minimum_size=1024,
)

_default_origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://192.168.56.1:3000",
]
_env_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_default_origins + _env_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================================
# API ROUTES
# ==========================================================

app.include_router(
    operational_router,
    prefix="/api",
)

app.include_router(
    ai_router,
    prefix="/api",
)


# ==========================================================
# ROOT
# ==========================================================

@app.get("/")
def root():
    return {
        "service": "ReliefSync API",
        "status": "running",
        "version": "1.0.0",
    }


# ==========================================================
# HEALTH CHECK
# ==========================================================

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "reliefsync-api",
    }