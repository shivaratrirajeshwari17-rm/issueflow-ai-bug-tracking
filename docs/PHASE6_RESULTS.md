# Phase 6: FastAPI Inference Integration

## Implemented

- FastAPI startup loads the category and severity joblib artifacts and all-MiniLM-L6-v2.
- `/health`, `/ready`, `/models`, `/predict`, and `/embed` endpoints.
- Pydantic request and response schemas.
- `X-Internal-Key` protection on all internal inference endpoints except health.
- Shared `issueflow-text` preprocessing package used by training and inference.
- Express content hashes and idempotent analysis checks.
- BugFeature persistence for embeddings.
- Timeout and limited retry calls from Express.
- Pending, succeeded, and failed AI state on bugs.
- Re-analysis endpoint and UI re-analysis button.

## Verified behavior

- 5 FastAPI tests passed.
- 14 Express tests passed.
- Real prediction and embedding responses are stored in a test database.
- Simulated FastAPI failure leaves bug creation successful and stores `ai.status=failed`.
- `X-Internal-Key` is required for `/predict`, `/embed`, and `/models`.
- `/ready` does not report ready until model loading succeeds.

## Remaining limitations

- Large Sentence Transformer and trained artifacts are not committed.
- A clean clone must train or fetch versioned artifacts before FastAPI becomes ready.
- The Docker AI image requires local `ml/artifacts` files or a later artifact-download mechanism.
- Priority confidence is rule metadata, not a calibrated ML probability.
