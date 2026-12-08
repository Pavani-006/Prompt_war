import io
import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app.core.config import get_settings
from app.core.database import SQLiteRepository, reset_repository_cache
from app.main import create_app


def make_png_bytes(color=(90, 40, 200)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (32, 32), color=color)
    img.save(buf, format="PNG")
    return buf.getvalue()


@pytest.fixture()
def test_env(tmp_path, monkeypatch):
    db_path = str(tmp_path / "test_findora.db")
    upload_dir = str(tmp_path / "uploads")
    monkeypatch.setenv("SQLITE_DB_PATH", db_path)
    monkeypatch.setenv("LOCAL_UPLOAD_DIR", upload_dir)
    monkeypatch.setenv("ALLOW_DEV_AUTH", "true")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    monkeypatch.setenv("FIREBASE_PROJECT_ID", "")
    get_settings.cache_clear()

    repo = SQLiteRepository(db_path)
    reset_repository_cache(repo)
    yield repo
    reset_repository_cache(None)
    get_settings.cache_clear()


@pytest.fixture()
def client(test_env):
    app = create_app()
    with TestClient(app) as c:
        yield c


@pytest.fixture()
def user_headers(client):
    res = client.post(
        "/api/auth/dev-login",
        json={"email": "owner@campus.edu", "name": "Owner One", "role": "user"},
    )
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def finder_headers(client):
    res = client.post(
        "/api/auth/dev-login",
        json={"email": "finder@campus.edu", "name": "Finder Two", "role": "user"},
    )
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture()
def admin_headers(client):
    res = client.post(
        "/api/auth/dev-login",
        json={"email": "admin@findora.ai", "name": "Admin Reviewer", "role": "admin"},
    )
    token = res.json()["token"]
    return {"Authorization": f"Bearer {token}"}
