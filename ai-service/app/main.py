import os
from contextlib import asynccontextmanager
import numpy as np
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

from app.core.model_registry import registry
from app.core.preprocess import build_text
from app.core.similarity import rank_similar
from app.schemas import (
    EmbedRequest,
    EmbedResponse,
    PredictRequest,
    PredictResponse,
    SimilarRequest,
    SimilarResponse,
    TaskPrediction,
)


@asynccontextmanager
async def lifespan(_app):
    registry.load()
    yield


app = FastAPI(title="IssueFlow AI Service", version="0.1.0", lifespan=lifespan)


class HealthResponse(BaseModel):
    status: str
    service: str
    detail: str | None = None


def require_internal_key(x_internal_key: str = Header(default=None)):
    expected = os.getenv("INTERNAL_KEY")
    if not expected or x_internal_key != expected:
        raise HTTPException(status_code=401, detail="Invalid internal key")


def priority_rule(severity, environment):
    affected = str(environment.get("affectedUsers", environment.get("affected_users", "unknown"))).lower()
    reproducibility = str(environment.get("reproducibility", "unknown")).lower()
    if severity == "critical" and (affected in {"many", "all"} or environment.get("production")):
        return "P0"
    if severity == "critical":
        return "P1"
    if severity == "major" and (affected in {"many", "all"} or reproducibility in {"always", "consistent"}):
        return "P1"
    if severity == "major":
        return "P2"
    if severity == "moderate":
        return "P2"
    return "P3"


@app.get("/health", response_model=HealthResponse)
def health():
    return {"status": "ok", "service": "fastapi"}


@app.get("/ready", response_model=HealthResponse)
def ready():
    if not registry.ready:
        raise HTTPException(status_code=503, detail=registry.error or "Models are not loaded")
    return {"status": "ok", "service": "fastapi", "detail": "models loaded"}


@app.get("/models")
def models(x_internal_key: str = Header(default=None)):
    require_internal_key(x_internal_key)
    return {"ready": registry.ready, "error": registry.error, "metadata": registry.metadata}


@app.post("/predict", response_model=PredictResponse)
def predict(request: PredictRequest, x_internal_key: str = Header(default=None)):
    require_internal_key(x_internal_key)
    if not registry.ready:
        raise HTTPException(status_code=503, detail=registry.error or "Models are not loaded")
    text = build_text(request.title, request.description, request.steps_to_reproduce)
    category_probabilities = registry.category.predict_proba([text])[0]
    category_index = int(np.argmax(category_probabilities))
    category = registry.category.classes_[category_index]
    severity_probabilities = registry.severity.predict_proba([text])[0]
    severity_index = int(np.argmax(severity_probabilities))
    severity = registry.severity.classes_[severity_index]
    priority = priority_rule(severity, request.environment)
    return {
        "bug_id": request.bug_id,
        "content_hash": request.content_hash,
        "category": {"label": str(category), "confidence": float(category_probabilities[category_index])},
        "severity": {"label": str(severity), "confidence": float(severity_probabilities[severity_index])},
        "priority": {"label": priority, "confidence": 1.0},
        "model_versions": {
            "category": registry.metadata.get("category", {}).get("version", "phase5-v1"),
            "severity": registry.metadata.get("severity", {}).get("version", "phase5-v1"),
            "priority": "rule-v1"
        }
    }


@app.post("/embed", response_model=EmbedResponse)
def embed(request: EmbedRequest, x_internal_key: str = Header(default=None)):
    require_internal_key(x_internal_key)
    if not registry.ready:
        raise HTTPException(status_code=503, detail=registry.error or "Models are not loaded")
    text = build_text(request.title, request.description, request.steps_to_reproduce)
    embedding = registry.embedding_model.encode([text], normalize_embeddings=True)[0]
    return {
        "bug_id": request.bug_id,
        "content_hash": request.content_hash,
        "embedding": [float(value) for value in embedding],
        "embedding_model": "sentence-transformers/all-MiniLM-L6-v2"
    }


@app.post("/similar", response_model=SimilarResponse)
def similar(request: SimilarRequest, x_internal_key: str = Header(default=None)):
    require_internal_key(x_internal_key)
    return {
        "results": rank_similar(
            request.query_embedding,
            request.candidates,
            request.embedding_model,
            request.limit,
        )
    }
