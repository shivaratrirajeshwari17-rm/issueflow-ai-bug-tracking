# IssueFlow

IssueFlow is an AI-powered bug-tracking, classification, duplicate-detection, and developer-recommendation portfolio project.

The repository is organized as a monorepo:

```text
client/      React and Vite frontend
server/      Express API
ai-service/  FastAPI inference service
ml/          Offline training and evaluation
docs/        Specifications and project documentation
```

## Phase 1 status

Phase 1 establishes the scaffold, health checks, lint/test/build configuration, and CI. Application behavior is implemented in later phases.

## Prerequisites

- Node.js 24 LTS
- npm 11
- Python 3.14
- MongoDB for later application phases
- Docker Desktop is optional for Phase 1

## Install

```powershell
npm install
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
python -m pip install -e .\\ai-service
python -m pip install -e .\\ml
```

## Run

```powershell
npm run dev
uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8000 --reload
```

## Environment

Copy `.env.example` to `.env` and replace placeholder secrets. Never commit `.env`.

## MongoDB verification

MongoDB is required for persistent application startup:

- Local Docker: run `docker compose up mongodb`
- Existing MongoDB: set `MONGODB_URI`
- Temporary isolated verification: `npm run verify-db --workspace @issueflow/server`

The temporary verification uses `mongodb-memory-server` and does not replace a persistent MongoDB instance.
