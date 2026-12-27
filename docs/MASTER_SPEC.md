# IssueFlow: Master Development Specification

For Google Antigravity. Source: `IssueFlow Master Development Prompt.pdf`.

## 0. Role and working rules

Build IssueFlow as a production-style portfolio project: an AI-powered bug-tracking, classification, and duplicate-detection system that can be demonstrated and defended in a full-stack or AI/ML internship interview.

1. Build working functionality. Do not use mock APIs, placeholder pages, random or hardcoded predictions, or invented metrics.
2. Work in the phases in Section 15. Before each phase, state the plan and files to be touched. After it, run tests, show real output, list incomplete work, and stop for approval.
3. Never delete or overwrite unrelated files. Inspect before editing. Ask before destructive commands or database resets.
4. Use current stable, mutually compatible versions. Check official documentation, pin versions, and commit lockfiles.
5. Never commit secrets, datasets, or large model files. Provide `.env.example` files.
6. If blocked by data, credentials, or free-tier limits, state the blocker and propose options. Do not fabricate a workaround.
7. Use classical ML and Sentence Transformers. Do not call an LLM API.
8. Record significant decisions in `docs/DECISIONS.md`: choice, alternatives, reason, trade-off.
9. Commit in small logical units with clear messages.

## 1. Product requirements

Software teams report, organize, classify, assign, track, and resolve bugs. A bug report includes title, description, error message or stack trace, reproduction steps, expected behavior, actual behavior, environment (OS, browser, app version), and project.

Core capabilities are category classification, severity and priority prediction, duplicate detection, developer recommendation, workflow, role-based access, team and project management, search and filtering, comments, activity history, and analytics.

AI output is always a suggestion: show confidence, let authorized users override it, keep predicted and final values, and never auto-close or auto-assign bugs.

Out of scope unless every phase passes: file attachments, email, real-time sockets, and GitHub or Slack integration.

### Roles

| Role | Permissions |
|---|---|
| Admin | Manage users, roles, teams, projects, and model information; see everything |
| Manager | Manage owned teams and projects; triage, assign, change priority, confirm duplicates, view team analytics |
| Developer | View team bugs; work on assigned bugs; change allowed statuses; comment; correct AI labels |
| Reporter/Tester | Submit bugs; view bugs in joined projects; edit own untriaged bugs; comment; verify fixes; reopen |

Enforce permissions on the server for every request, including team membership and object ownership. Hidden controls are not authorization.

### Workflow

Statuses:

`open -> triaged -> assigned -> in_progress -> in_review -> resolved -> closed`

Additional statuses: `reopened`, `duplicate`, and `rejected`.

- Manager/Admin: triage, assign, reject, mark duplicate.
- Assigned developer: `assigned -> in_progress -> in_review -> resolved`.
- Reporter or Manager: `resolved -> closed` or `resolved -> reopened`.
- `closed -> reopened` requires a reason.
- `reopened` returns to `assigned` or `triaged`.

Implement one server-side transition table with tests. Reject invalid transitions with HTTP 409 and log every status change.

## 2. Architecture

React/Vite browser -> Express API -> MongoDB Atlas

Express calls FastAPI through an internal key. FastAPI has read-only database access.

- The browser never calls FastAPI directly.
- Express owns authentication, business rules, and all database writes.
- FastAPI owns preprocessing, inference, and similarity.
- Training is offline under `ml/`; the API loads versioned artifacts only and never trains at request time.
- Shared text preprocessing is implemented in one Python package used by training and inference.

Monorepo layout:

```text
issueflow/
  client/        src/{api,components,features,pages,routes,hooks,lib}
  server/        src/{config,models,routes,controllers,services,middleware,validators,utils}, tests/
  ai-service/    app/{api,core,schemas,services}, artifacts/, tests/
  ml/            data/, notebooks/, src/{ingest,clean,split,train,evaluate}, reports/
  docs/
  docker-compose.yml
  .github/workflows/ci.yml
```

## 3. Frontend

Use React, Vite, Tailwind CSS, shadcn/ui, React Router, Axios, and Recharts. JavaScript throughout unless TypeScript is requested.

Pages: Login, Register, Dashboard, Bug List, New Bug, Bug Detail, Duplicate Review, Projects, Teams, Analytics, Admin, Profile, 403, and 404.

Requirements:

- Responsive and keyboard accessible.
- Labelled form fields and clear loading, empty, error, and skeleton states.
- One Axios instance with a rotating-refresh interceptor that avoids parallel refresh loops.
- Protected and role-guarded routes.
- Bug filters are represented in the URL and preserve pagination/filter state.
- AI suggestions show predictions, confidence, model version, and authorized override controls.

## 4. Database

MongoDB with Mongoose. All collections have timestamps and ObjectId references.

| Collection | Key fields | Required indexes |
|---|---|---|
| users | name, email, passwordHash, role, skills category/level, capacity, availability, isActive | unique email |
| refreshTokens | userId, tokenHash, familyId, expiresAt, revokedAt | tokenHash, TTL expiresAt |
| teams | name, managerId, memberIds[] | memberIds |
| projects | name, key, teamId, description, isArchived | unique key, teamId |
| bugs | key, projectId, title, description, errorMessage, stepsToReproduce[], expected, actual, environment, status, category, severity, priority, ai, reporterId, assigneeId, duplicateOfId, resolvedAt, closedAt, version | unique key; projectId/status; assigneeId/status; text |
| bugFeatures | bugId, projectId, embedding[], embeddingModel, errorSignature, contentHash | unique bugId; projectId |
| comments | bugId, authorId, body | bugId/createdAt |
| activities | bugId, actorId, action, from, to, meta | bugId/createdAt |
| duplicateLinks | bugId, candidateBugId, scores, state, decidedBy | unique bug pair |
| aiFeedback | bugId, task, predicted, final, modelVersion, userId | task/createdAt |
| counters | projectId, sequence | unique projectId |

Use atomic counters for keys such as `WEB-42` and optimistic concurrency on bug updates. Regenerate features when `contentHash` changes. A duplicate target must be canonical, in the same project, and cannot create a cycle.

## 5. API

Prefix every API route with `/api/v1`.

Validate every body, query, and parameter. Errors use:

```json
{"error":{"code":"string","message":"string","details":{},"requestId":"string"}}
```

Lists use:

```json
{"data":[],"page":1,"limit":20,"total":0}
```

Publish OpenAPI documentation.

### Express endpoints

- Auth: `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`; `GET/PATCH /auth/me`
- Users: `GET /users`; `PATCH /users/:id`, `/users/:id/role`
- Teams: `GET/POST /teams`; `GET/PATCH /teams/:id`; `POST/DELETE /teams/:id/members`
- Projects: `GET/POST /projects`; `GET/PATCH /projects/:id`
- Bugs: `GET/POST /bugs`; `GET/PATCH /bugs/:id`; `POST /bugs/:id/transition`, `/assign`, `/analyze`
- Duplicates: `POST /bugs/check-duplicates`; `GET /bugs/:id/similar`; `POST /bugs/:id/duplicate-decision`
- Recommendations: `GET /bugs/:id/recommendations`
- Collaboration: `GET/POST /bugs/:id/comments`; `GET /bugs/:id/activity`
- Analytics: `GET /analytics/summary`, `/trends`, `/distribution`, `/workload`
- System: `GET /health`, `/ready`, `/models`

### FastAPI internal endpoints

All internal endpoints except health require `X-Internal-Key`:

- `POST /predict`
- `POST /embed`
- `POST /similar`
- `GET /models`
- `GET /health`
- `GET /ready`

Use Pydantic request and response models. Recommendation logic remains in Express because it uses live workload data.

## 6. Data requirements

Data audit is Phase 1 of ML work. No training occurs before the audit is reported.

Candidate sources include public Eclipse/Mozilla Bugzilla data, published duplicate datasets, and permissively licensed labelled GitHub issues. Verify existence, access, and license; record source, license, date, and checksum.

For the category mapping, map UI, Backend, Database, Authentication, Performance, and Other. Add reviewed mapping documentation and a labelling guideline. Supply at least 300 real reports in a gold test set with enough coverage for every class. Never evaluate against labels created by the same keyword rules used for weak training labels.

Map severity to critical, major, moderate, and minor. Evaluate whether Bugzilla `normal` labels are usable or should be excluded from training and report the effect.

Check real priority-label usefulness. If priority varies meaningfully, train a model. Otherwise use a documented rule based on predicted severity, environment, affected users, and reproducibility, displayed as rule-based rather than ML.

Synthetic data may seed demos and unit tests; it must never appear in evaluation. Clean exact duplicates, markup, personal data, URLs, paths, IDs, addresses, and timestamps while preserving exception names and error codes. Prevent leakage from comments, resolution, or later edits. Prefer chronological splits and keep duplicate clusters inside a split.

Use fixed seeds and one reproducible model command.

## 7. Classification and severity

Compare majority, TF-IDF with word/character features and Logistic Regression, TF-IDF with calibrated Linear SVM and Complement Naive Bayes, and Sentence Embeddings with Logistic Regression. Use scikit-learn pipelines so vectorizers fit on training data only.

Handle imbalance with class weights and tune using the split's appropriate cross-validation strategy. Select primarily by macro-F1, considering latency and memory.

Report accuracy, macro/weighted F1, per-class precision/recall, confusion matrix, critical recall and distant-level confusions for severity, reliability plots, and a validation-selected confidence threshold. Below the threshold, show “needs triage”.

Touch the test set once for the final report. Do not promise a target accuracy. If gains are minimal, report honestly and include error analysis.

Save `joblib` artifacts and metadata JSON containing version, data hash, library versions, metrics, date, and checksum. Never load untrusted artifacts.

## 8. Duplicate detection

Build text from title and description, weighting title extra, and include reproduction steps when practical. Handle stack traces separately.

Extract an error signature containing exception type, normalized message, and top stack frames. Lexical similarity uses TF-IDF cosine similarity. Semantic similarity uses normalized Sentence Transformer embeddings. Initial model: `all-MiniLM-L6-v2` at 384 dimensions.

Candidates are the union of top TF-IDF and semantic results within the same project, excluding the source bug. Do not filter by predicted category. Calculate:

`clip(semanticWeight * semantic + (1 - semanticWeight) * lexical + signatureBonus, 0, 1)`

Fit the weight and threshold on validation data.

Return the top five results in likely-duplicate/related bands with component scores and shared error terms. Similarity is a score, not a probability.

Evaluate TF-IDF, embeddings, and hybrid retrieval with Recall@1/5/10, MRR, and threshold precision/recall/F1 using hard negatives. Measure query latency at 1k and 10k bugs.

Start with NumPy cosine similarity over project vectors in `bugFeatures`. Cache only if measurements justify it. Document Atlas Vector Search as the scaling path. Re-index all vectors when changing embedding models.

## 9. Developer recommendation

Use an explainable weighted score, not an ML model:

`0.35*skillMatch + 0.25*historySimilarity + 0.15*categoryExperience + 0.25*(1-workloadRatio)`

- Eligibility: active, available developer in the project team.
- `skillMatch`: category level / 5.
- `historySimilarity`: mean of top three similarities to bugs resolved by the developer.
- `categoryExperience`: log-scaled resolved bugs in the category, normalized to 0–1.
- `workloadRatio`: open bugs weighted by priority divided by capacity, capped at 1.

Keep weights configurable. Document cold-start defaults. Return the top three candidates with factors and a plain-language reason. Managers make assignments. Test ranking, ties, and cold start.

## 10. Service integration and failure handling

React requests duplicate suggestions before submission with debounce or button activation.

Express creates a bug with `ai.status=pending`, calls FastAPI for predictions and embedding, then stores results, features, and suggested duplicate links. Bug creation succeeds if FastAPI is slow or unavailable. Use timeouts and limited retries, expose pending/failed state, and provide re-analysis.

Pass a request ID through all services. Analysis is idempotent and ignores results for outdated content hashes. Models load once at FastAPI startup; `/ready` fails until loading succeeds.

## 11. Security

- Hash passwords with bcrypt or argon2.
- Public registration always creates a Reporter. The first Admin comes from a seed script.
- Short-lived access token is memory-only. Rotating refresh token is in an HttpOnly, Secure, SameSite cookie and stored hashed. Implement reuse detection and logout revocation.
- Protect cookie-based endpoints with CSRF.
- Allow-list CORS origins.
- Validate schemas, prevent NoSQL injection, block mass assignment, limit request size, set security headers, and rate-limit auth and AI endpoints.
- Render user text safely.
- Never place secrets or bug contents in logs or stack traces in production responses.
- Run dependency audits in CI and document known limitations in `docs/SECURITY.md`.

## 12. Testing

| Layer | Coverage |
|---|---|
| Express | Jest or Vitest, Supertest, isolated database: auth, permission matrix, cross-team access, transitions, pagination, AI-down behavior |
| FastAPI | pytest: preprocessing, schemas, internal key, model loading, similarity ordering |
| ML | Leakage checks, reproducibility, metrics, smoke examples |
| React | Vitest and Testing Library: forms, guards, loading/error states |
| End to end | Playwright: register, report, suggestions, triage, assign, resolve, close |

CI runs lint, tests, and builds. Final validation includes clean-clone setup and source searches for mocks, TODOs, and hardcoded predictions. Provide a seed script with clearly labelled demo data and demo accounts.

## 13. Deployment

Use Docker Compose for local MongoDB and all services. Production: static frontend on Vercel/Netlify, Express and FastAPI containers on Render or another host, MongoDB Atlas, and versioned model artifacts from GitHub Releases or a model hub.

Before choosing a host, verify free-tier memory, sleep, and storage limits. Sentence Transformers/PyTorch may exceed small-instance memory. Measure it and consider CPU-only wheels, ONNX Runtime, or another host.

Proxy `/api` through the frontend host where possible. Deliver Dockerfiles, environment-variable table, health checks, production CORS, smoke test, and rollback steps. Ask before creating paid resources.

## 14. Documentation

The README must cover problem statement, features, screenshots, live demo and demo accounts (only when real), architecture, stack, local setup, environment variables, training commands, measured baselines/results, API docs, testing, deployment, limitations/future work, licence, and data attribution.

Also deliver:

- `docs/ARCHITECTURE.md`
- `docs/API.md`
- `docs/DATABASE.md`
- `docs/MODEL_CARD.md`
- `docs/DECISIONS.md`
- `docs/INTERVIEW_GUIDE.md`
- `docs/SECURITY.md`
- `docs/PROGRESS.md`

The interview guide must explain TF-IDF, embeddings, cosine similarity, macro-F1, calibration, leakage, threshold choice, refresh-token rotation, and AI-outage handling using this project’s code and measured numbers, plus a five-minute demo script.

## 15. Phases

| Phase | Work | Done when |
|---|---|---|
| 0 | Read spec, inspect repo, list questions/risks, finalize structure/versions | Author approves plan |
| 1 | Scaffolding, configuration, health checks, lint, CI | All services start |
| 2 | Data audit, mapping, cleaning, gold-set file | Audit approved and gold set labelled |
| 3 | Auth, roles, users, teams, projects with UI | Permission tests pass |
| 4 | Bugs, workflow, comments, activity, search with UI | End-to-end bug lifecycle works without AI |
| 5 | Classification, severity, priority training/evaluation | Reproducible report beats or honestly compares baselines |
| 6 | FastAPI inference and integration | Real predictions in UI; outage handled |
| 7 | Duplicate detection | Retrieval comparison reported and UI works |
| 8 | Developer recommendation | Explainable ranking tests pass |
| 9 | Analytics and UI polish | Figures match database queries |
| 10 | Security review, full tests, documentation | Clean-clone setup succeeds |
| 11 | Deployment | Live smoke test passes |

At the end of each phase report what was built, files changed, commands run, test results, decisions, known gaps, and three interview questions with short answers. Update `docs/PROGRESS.md` so another session can resume safely.
