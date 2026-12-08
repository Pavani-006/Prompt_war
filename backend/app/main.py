from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api import (
    routes_admin,
    routes_auth,
    routes_health,
    routes_items,
    routes_matches,
    routes_notifications,
    routes_verification,
)
from app.core.config import ROOT_DIR, get_settings
from app.core.database import get_repository
from app.services.sample_data import seed_sample_demo_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    repo = get_repository()
    if len(repo.list_items()) == 0:
        seed_sample_demo_data(repo)
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Findora AI — The Lost & Found Detective",
        version="1.0.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(routes_health.router)
    app.include_router(routes_auth.router)
    app.include_router(routes_items.router)
    app.include_router(routes_matches.router)
    app.include_router(routes_verification.router)
    app.include_router(routes_notifications.router)
    app.include_router(routes_admin.router)

    # Serve production Vite build when present (e.g., on Google Cloud Run)
    dist_dir = ROOT_DIR / "frontend" / "dist"
    if dist_dir.is_dir():
        assets_dir = dist_dir / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def serve_spa(full_path: str):
            if full_path.startswith("api/") or full_path == "health":
                raise HTTPException(status_code=404, detail="Not found")
            candidate = (dist_dir / full_path).resolve()
            if full_path and candidate.is_file() and str(candidate).startswith(str(dist_dir.resolve())):
                return FileResponse(candidate)
            return FileResponse(dist_dir / "index.html")

    return app


app = create_app()
