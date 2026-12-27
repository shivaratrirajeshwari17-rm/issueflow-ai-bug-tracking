# IssueFlow

IssueFlow is a bug-tracking application with AI-assisted category and severity suggestions and within-project duplicate retrieval. AI output is advisory; people retain control of bug status and duplicate decisions.

> **Project status:** Core workflows and Phase 10 security checks are implemented; Phase 11 deployment remains. One Python dependency advisory is temporarily excepted because no fixed Pillow release is available from the configured package index. See [Progress](docs/PROGRESS.md) and [Security](docs/SECURITY.md).

## Features implemented

- Account registration, login, refresh/logout, role-based access, teams, and projects.
- Bug reporting, filtering/search, assignment, workflow transitions, comments, and activity history.
- AI-suggested category and severity, plus a transparent rule-based priority suggestion.
- Pre-submission similar-report checks; bug-detail similarity results with lexical, semantic, and error-signature components.
- Manager/admin duplicate decisions with persisted review records.
- Explainable top-three developer recommendations based on skill match, resolved-bug history, category experience, and current workload.
- Project-scoped dashboard and analytics for bug summaries, distributions, trends, and developer workload.
- Separate React client, Express API, FastAPI inference service, and offline ML code.

A live deployment and the remaining roadmap work are not implemented. There is no live demo, published demo account, or screenshot set at this time.

## Architecture and stack

```text
React + Vite client
        | /api/v1
        v
Express + Mongoose API ------ MongoDB
        |
        | internal-key protected prediction, embedding, similarity requests
        v
FastAPI + scikit-learn + Sentence Transformers

ml/ contains offline training, evaluation, and data-processing code.
```

- JavaScript: React 19, Vite 8, Express 5, Mongoose 9.
- Python: FastAPI, scikit-learn, NumPy, Sentence Transformers.
- Local development defaults: client `5173`, Express `4000`, FastAPI `8000`, MongoDB `27017`.

## Prerequisites

- Node.js 24 or newer and npm 11 or newer.
- Python 3.14.
- A reachable MongoDB instance for persistent application use. Docker Compose can start MongoDB locally.
- Model artifacts and their source data for a ready FastAPI inference service; these are not included in Git.

## Local setup

From the repository root in PowerShell:

```powershell
npm install
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e .\ai-service
.\.venv\Scripts\python.exe -m pip install -e .\ml
```

Start MongoDB with Docker Compose, or configure `MONGODB_URI` to point to an existing instance:

```powershell
docker compose up -d mongodb
```

For local development, set the relevant process environment variables in the terminals that run the services. The Express internal key and FastAPI internal key must match:

```powershell
$env:NODE_ENV = "development"
$env:MONGODB_URI = "mongodb://127.0.0.1:27017/issueflow"
$env:CLIENT_ORIGIN = "http://127.0.0.1:5173"
$env:AI_SERVICE_URL = "http://127.0.0.1:8000"
$env:INTERNAL_API_KEY = "local-development-key"
$env:INTERNAL_KEY = $env:INTERNAL_API_KEY
$env:JWT_ACCESS_SECRET = "replace-with-a-long-local-access-secret"
$env:JWT_REFRESH_SECRET = "replace-with-a-different-long-local-refresh-secret"
```

Run each service in its own terminal:

```powershell
npm run dev --workspace=@issueflow/server
```

```powershell
$env:INTERNAL_KEY = $env:INTERNAL_API_KEY
.\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir ai-service --host 127.0.0.1 --port 8000 --reload
```

```powershell
npm run dev --workspace=@issueflow/client
```

Open `http://127.0.0.1:5173`. The client proxies `/api` requests to Express. FastAPI's interactive API page is at `http://127.0.0.1:8000/docs` when the service is running.

[`.env.example`](.env.example) lists the Compose environment variables. Copy it to `.env` for Compose variable substitution, replace development placeholders, and never commit `.env`. For direct local processes, set variables in the process environment as shown above; the application does not load `.env` itself.

### MongoDB verification

```powershell
npm run verify-db --workspace=@issueflow/server
```

This command uses a temporary MongoDB Memory Server and verifies test persistence; it is not a persistent local or hosted database.

## Model data and artifacts

Raw issue data, the gold-set CSV, and trained model artifacts are excluded from Git. A clean clone therefore cannot train or serve predictions until the required data and artifacts are supplied locally. Follow [the data audit](docs/DATA_AUDIT.md), [the ML data directory instructions](ml/data/README.md), and [the model card](docs/MODEL_CARD.md); verify source terms before reusing data.

The AI service expects these files under `ml/artifacts` by default:

- `category-with-normal-model.joblib`
- `severity-with-normal-model.joblib`

It also loads `all-MiniLM-L6-v2`. Until the required artifacts and embedding model are available, `/ready` may return `503` and AI inference is unavailable. Bug creation is designed to remain usable when the AI service fails.

Once local source data and the labelled CSV are available, the main training/evaluation commands are:

```powershell
.\.venv\Scripts\python.exe ml/src/train_evaluate.py category
.\.venv\Scripts\python.exe ml/src/train_evaluate.py severity
.\.venv\Scripts\python.exe ml/src/train_evaluate.py severity --exclude-normal
.\.venv\Scripts\python.exe ml/src/evaluate_embeddings.py category
.\.venv\Scripts\python.exe ml/src/evaluate_embeddings.py severity
```

Additional threshold and reliability commands, results, and caveats are documented in [Phase 5 results](docs/PHASE5_RESULTS.md).

## API overview

All Express routes use `/api/v1`. Implemented route areas include:

- Authentication: `/auth`
- Users: `/users`
- Teams and projects: `/teams`, `/projects`
- Bugs and collaboration: `/bugs`, `/bugs/:id/comments`, `/bugs/:id/activity`
- Duplicate retrieval and decisions: `/bugs/check-duplicates`, `/bugs/:id/similar`, `/bugs/:id/duplicate-decision`
- Developer recommendations: `/bugs/:id/recommendations`
- Analytics: `/analytics/summary`, `/analytics/trends`, `/analytics/distribution`, `/analytics/workload`
- Health/readiness: `/health`, `/ready`

FastAPI exposes `/health`, `/ready`, `/models`, `/predict`, `/embed`, and internal `/similar`. Internal inference and similarity endpoints require `X-Internal-Key`. The Express API does not yet have a standalone generated OpenAPI reference; the route inventory is in the [master specification](docs/MASTER_SPEC.md).

## Evaluation and known limitations

### Classification

The historical Phase 5 report records category test macro-F1 `0.358904` and severity test macro-F1 `0.310516` for the validation-selected TF-IDF models. The embedding severity comparison reported test macro-F1 `0.415410`.

**Treat these values as provisional, not independent gold-set performance.** The 300 category/severity labels were generated by deterministic rules and overrides, not independently hand-labelled. The class distribution is highly imbalanced, and [the progress record](docs/PROGRESS.md) documents this qualification.

### Duplicate detection

The initial hybrid uses semantic weight `0.6`, signature bonus `0.1`, and a likely-duplicate threshold of `0.75`; these are heuristics, not values fitted on validation data. No verified duplicate clusters or duplicate-of links are present in the available gold/training samples, so Recall@k, MRR, and threshold precision/recall/F1 are not available.

A local NumPy cosine-only microbenchmark measured `19.28 ms` for 1k vectors and `189.24 ms` for 10k vectors. It excludes database access, network transfer, lexical scoring, and request serialization, and should not be read as end-to-end query latency. See [Phase 7 progress and limitations](docs/PROGRESS.md).

### Developer recommendations

The recommendation API returns up to three available, active developers who belong to the bug's project team. Its weighted ranking combines skill match, cosine similarity to that developer's top three resolved bugs, log-scaled resolved experience in the bug category, and inverse priority-weighted workload. Similarity comparisons skip embedding vectors from other model versions. Managers/admins can assign from the recommendations in the bug detail UI; recommendations never assign automatically.

Default weights are `0.35` skill, `0.25` history, `0.15` category experience, and `0.25` workload fit. Override them with `RECOMMENDATION_WEIGHT_SKILL_MATCH`, `RECOMMENDATION_WEIGHT_HISTORY_SIMILARITY`, `RECOMMENDATION_WEIGHT_CATEGORY_EXPERIENCE`, and `RECOMMENDATION_WEIGHT_WORKLOAD`; the API normalizes configured weights to sum to 1. Workload points are P0=4, P1=3, P2=2, P3=1, with missing priority treated as P2. Ten resolved bugs in a category saturate the category-experience factor. A cold-start developer has zero skill/history/category factors and starts with the workload-fit component only.

### Analytics

The analytics API and UI aggregate MongoDB records, scoped to projects visible to the signed-in user; Admins can see all projects. Summary counts distinguish active workflow bugs, resolved/closed bugs, and duplicates. Trends use UTC calendar days and the requested 7–365-day window; distributions group unset values as `Uncategorized`. Workload reports active assigned bugs with the same P0-P3 weighting and capacity defaults used by developer recommendations. Users without visible projects receive empty results, not cross-team data. These are current-state aggregates, not historical snapshots.

### Other limitations

- Persistent MongoDB, Docker-based full-stack startup, clean-clone model setup, and production deployment have not been verified.
- The model and raw-data files are local-only; a reproducible artifact/data distribution workflow remains needed.
- A documented temporary CI exception remains for Pillow CVE-2026-137940; update Pillow and remove the exception when a fixed release is available.
- Hosted deployment and production TLS/CORS/cookie verification remain.
- Phase 7 duplicate-detection evaluation remains limited by the lack of verified duplicate-pair labels.
- No project-level `LICENSE` file is present. Do not assume the repository code is licensed for redistribution. Dataset terms and attribution are tracked separately in [the data audit](docs/DATA_AUDIT.md).

## Tests and builds

```powershell
npm run lint
npm run test
npm run build
.\.venv\Scripts\python.exe -m pytest ai-service\tests ml\tests
```

At the latest validation, the backend had 33 passing tests, the frontend had 3, and the AI-service/ML suites had 14. Monorepo lint and the production build passed. npm audit found no vulnerabilities; pip-audit found no unexcepted vulnerabilities. See [the progress log](docs/PROGRESS.md) for phase-specific validation.

## Documentation

- [Master specification](docs/MASTER_SPEC.md)
- [Progress and remaining work](docs/PROGRESS.md)
- [Architecture decisions](docs/DECISIONS.md)
- [Data audit](docs/DATA_AUDIT.md)
- [Model card](docs/MODEL_CARD.md)
- [Security](docs/SECURITY.md)
- [Phase 5 results](docs/PHASE5_RESULTS.md)
- [Phase 6 results](docs/PHASE6_RESULTS.md)
