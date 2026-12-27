from fastapi.testclient import TestClient
import os
from app.main import app

client = TestClient(app)
os.environ["INTERNAL_KEY"] = "test-internal-key"


def test_predict_requires_internal_key():
    response = client.post("/predict", json={
        "bug_id": "507f1f77bcf86cd799439011",
        "content_hash": "a" * 64,
        "title": "Crash",
        "description": "Application crashes on login",
        "steps_to_reproduce": ["Open app", "Log in"]
    })
    assert response.status_code == 401


def test_embed_requires_internal_key():
    response = client.post("/embed", json={
        "bug_id": "507f1f77bcf86cd799439011",
        "content_hash": "a" * 64,
        "title": "Crash",
        "description": "Application crashes on login"
    })
    assert response.status_code == 401


def test_predict_accepts_internal_key_when_ready():
    if not __import__("app.core.model_registry", fromlist=["registry"]).registry.ready:
        return
    response = client.post("/predict", headers={"X-Internal-Key": "test-internal-key"}, json={
        "bug_id": "507f1f77bcf86cd799439011",
        "content_hash": "a" * 64,
        "title": "Login crashes",
        "description": "The application crashes after invalid authentication",
        "steps_to_reproduce": ["Open login", "Submit invalid password"]
    })
    assert response.status_code == 200
    assert response.json()["category"]["label"] in {"UI", "Backend", "Database", "Authentication", "Performance", "Other"}
