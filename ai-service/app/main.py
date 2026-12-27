import os
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel

app = FastAPI(title="IssueFlow AI Service", version="0.1.0")


class HealthResponse(BaseModel):
    status: str
    service: str


@app.get("/health", response_model=HealthResponse)
def health():
    return {"status": "ok", "service": "fastapi"}


@app.get("/ready", response_model=HealthResponse)
def ready():
    return {"status": "ok", "service": "fastapi"}
