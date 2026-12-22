from fastapi.testclient import TestClient

from app.db import to_sqlalchemy_url
from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_unknown_path_uses_error_shape():
    response = client.get("/api/nothing")
    assert response.status_code == 404
    assert response.json() == {"error": "NOT_FOUND"}


def test_cors_allows_only_listed_origin():
    allowed = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5173"
    other = client.get("/api/health", headers={"Origin": "https://example.com"})
    assert "access-control-allow-origin" not in other.headers


def test_database_url_uses_psycopg():
    assert to_sqlalchemy_url("postgresql://u:p@host:5432/db") == "postgresql+psycopg://u:p@host:5432/db"
