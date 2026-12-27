from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.json()["service"] == "fastapi"


def test_ready():
    response = client.get("/ready")
    assert response.status_code in {200, 503}
