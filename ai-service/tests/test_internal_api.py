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


def test_similar_requires_internal_key():
    response = client.post("/similar", json={
        "embedding_model": "sentence-transformers/all-MiniLM-L6-v2",
        "query_embedding": [1.0] * 384,
        "candidates": []
    })
    assert response.status_code == 401


def test_similar_ranks_only_matching_embedding_models():
    response = client.post("/similar", headers={"X-Internal-Key": "test-internal-key"}, json={
        "embedding_model": "model-v1",
        "query_embedding": [1.0] + [0.0] * 383,
        "candidates": [
            {"bug_id": "less-similar", "embedding_model": "model-v1", "embedding": [0.5, 0.8660254] + [0.0] * 382},
            {"bug_id": "best", "embedding_model": "model-v1", "embedding": [1.0] + [0.0] * 383},
            {"bug_id": "wrong-model", "embedding_model": "model-v2", "embedding": [1.0] + [0.0] * 383}
        ]
    })
    assert response.status_code == 200
    assert [row["bug_id"] for row in response.json()["results"]] == ["best", "less-similar"]
    assert response.json()["results"][0]["semantic_similarity"] == 1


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
