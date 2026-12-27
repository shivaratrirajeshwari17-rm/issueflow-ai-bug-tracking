# IssueFlow Progress

## Phase 0

Status: pending author approval

### Completed

- Read the attached master development prompt.
- Confirmed the workspace is empty.
- Confirmed Git, Docker, and local application structure are not initialized.
- Recorded the target monorepo and architecture.
- Captured initial runtime/package versions available in this environment.

### Workspace findings

- Repository root: `D:\IssueFlow`
- Git repository: no
- Existing source/config files: none
- Node.js: `24.18.0`
- npm: `11.16.0`
- Python: `3.14.6`
- pip: `26.1.2`
- Docker CLI: unavailable
- Live package registry versions checked:
  - React `19.3.1`
  - Vite `8.4.6`
  - Express `5.3.0`
  - Mongoose `9.13.6`
  - React Router DOM `7.18.8`
  - Axios `1.23.0`
  - Recharts `3.11.3`
  - Tailwind CSS `4.3.5`
  - Vitest `5.1.2`
  - FastAPI `0.168.0`
  - Uvicorn `0.56.0`
  - Pydantic `2.14.4`
  - scikit-learn `1.10.0`
  - torch `2.16.0`
  - sentence-transformers `6.3.0`

### Phase 0 plan

No application code will be written.

Before Phase 1:

1. Approve the monorepo structure and dependency baseline.
2. Initialize Git and the root project.
3. Create the client, server, AI service, ML, and docs structure.
4. Pin exact versions and lockfiles.
5. Add environment examples and health endpoints.
6. Add linting, tests, Docker Compose, and CI.

### Known gaps and decisions needed

- Confirm MongoDB installation policy: local Docker or an existing MongoDB Atlas account.
- Confirm Docker availability on the development machine.
- Confirm whether Python 3.14 is supported by the chosen PyTorch/Sentence Transformers stack.
- Phase 2 requires licence verification and access to defect datasets.
- Priority labels may be too noisy and may become a transparent rule-based feature.
- Phase 11 should not incur paid resources without explicit approval.

### Planned test/validation in Phase 1

- All three services start.
- Health endpoints respond.
- Root lint and test commands pass.
- Docker Compose starts local MongoDB and services if Docker is installed.
- CI executes lint, tests, and builds.

### Commands run

- `Get-ChildItem -Force -Path .`
- `node --version`
- `npm --version`
- `python --version`
- `pip --version`
- `docker --version`
- `npm view <package> version` for the package baseline
- `python -m pip index versions torch`
- `python -m pip index versions sentence-transformers`

### Test results

- No application tests exist because this is documentation-only Phase 0.
- Verified that all three planning documents were created and contain the expected content.

### Incomplete

- No application code or infrastructure has been created.
- Exact package pins and lockfiles remain pending compatibility checks in Phase 1.
- Docker is not installed or is not on `PATH`.
- Git is not initialized.

### Phase 0 interview questions

1. **Why separate Express and FastAPI?**
   Answer: Express owns authentication, authorization, and database writes; FastAPI owns isolated ML preprocessing and inference and can scale independently.
2. **Why is AI output only a suggestion?**
   Answer: A model can be wrong and should not silently close or assign bugs or alter user-controlled labels without review and recorded feedback.
3. **Why is a data audit before training necessary?**
   Answer: It establishes licence, data quality, class balance, split safety, label noise, and leakage risks before any metrics could be treated as meaningful.

### Resume instructions

Do not start Phase 1 until this plan is approved.

## Phase 1

Status: complete, pending author approval

### Built

- Initialized Git and connected `origin` to `https://github.com/shivaratrirajeshwari17-rm/issueflow-ai-bug-tracking.git`.
- Added npm workspaces for `client` and `server`.
- Added React/Vite frontend scaffold.
- Added Express service scaffold with `/api/v1/health` and `/api/v1/ready`.
- Added FastAPI scaffold with `/health` and `/ready`.
- Added Python virtual environment and editable AI/ML package configuration.
- Added Docker Compose configuration for MongoDB, Express, FastAPI, and React.
- Added GitHub Actions CI for Node and Python.
- Added environment-variable example and root README.
- Added exact package lockfile through `npm install`.

### Files touched

- Root configuration: `package.json`, `package-lock.json`, `.gitignore`, `.env.example`, `docker-compose.yml`, `README.md`
- Frontend: `client/`
- Express: `server/`
- FastAPI: `ai-service/`
- ML scaffold: `ml/`
- CI: `.github/workflows/ci.yml`
- Documentation: `docs/PROGRESS.md`, `docs/DECISIONS.md`

### Commands run

- `git init`
- `git remote add origin https://github.com/shivaratrirajeshwari17-rm/issueflow-ai-bug-tracking.git`
- `npm install`
- `npm run lint`
- `npm run test`
- `npm run build`
- `python -m venv .venv`
- `python -m pip install -e ./ai-service`
- `python -m pip install -e ./ml`
- `python -m pytest ai-service/tests`
- `python -m pytest ml/tests`
- Startup smoke checks for ports `4000`, `8000`, and `5173`

### Test results

- npm dependency audit: 0 vulnerabilities.
- Client test: 1 passed.
- Express test: 2 passed.
- Client production build: passed; `dist` generated.
- Lint: passed for client and server.
- AI service tests: 2 passed.
- ML scaffold test: 1 passed.
- Express `/api/v1/health`: HTTP 200.
- FastAPI `/health`: HTTP 200.
- Vite frontend: HTTP 200.

### Decisions

- Node.js 24 LTS and Python 3.14 are the baseline runtimes.
- ESLint 9.39.2 is used because ESLint 10 conflicts with the React Hooks plugin's declared peer range.
- Docker Compose is included even though Docker CLI is unavailable in this environment.

### Known gaps

- MongoDB is not yet connected.
- Docker could not be validated locally because Docker CLI is unavailable.
- Authentication, models, routes, UI phases, datasets, and ML code remain incomplete.
- React configuration should add an explicit React version setting to remove the lint warning.
- The combined Python CI command should be split or verified in CI for both AI and ML package roots.

### Phase 1 interview questions

1. **Why use npm workspaces?**
   Answer: Workspaces keep the monorepo dependency graph and lockfile coordinated while allowing independent client/server packages.
2. **Why are health and readiness separated?**
   Answer: Health indicates process liveness; readiness indicates whether required dependencies are available and should be used for orchestration.
3. **Why pin dependencies?**
   Answer: Pins and lockfiles make builds reproducible and reduce unintended changes across machines and CI.

## Phase 2

Status: source audit complete; hand labelling pending

### Built

- Audited candidate Eclipse, Mozilla, BugHub, and GitHub issue sources.
- Verified Eclipse sample licence metadata and checksum.
- Verified Mozilla Bugzilla REST API access.
- Added category mapping and gold-labelling guideline.
- Added a 300-report real-report gold-set builder.
- Generated 300 candidates: 100 Eclipse and 200 Mozilla.

### Files touched

- `docs/DATA_AUDIT.md`
- `docs/CATEGORY_MAPPING.md`
- `docs/GOLD_LABEL_GUIDELINE.md`
- `ml/data/README.md`
- `ml/src/build_gold_set.py`
- `ml/tests/test_gold_builder.py`
- `.gitignore`
- `docs/DECISIONS.md`

### Commands run

- Downloaded the 100-row Eclipse Zenodo sample.
- Recorded Eclipse MD5 and SHA-256 checksums.
- Queried Mozilla Bugzilla REST for 250 Core reports.
- `python ml/src/build_gold_set.py`
- Inspected gold-set source counts and missing fields.

### Test results

- Gold-set builder generated 300 rows.
- 100 Eclipse rows and 200 Mozilla rows.
- 0 missing titles and 0 missing descriptions after cleaning.
- No model training or test-set evaluation was performed.

### Known gaps

- The author must manually label `ml/data/gold_set_template.csv`.
- Gold-set class balance is not yet known.
- Several source licences require final human verification before training use.
- BugHub and the Hugging Face GitHub issue dataset are not approved until their underlying source licences are resolved.

### Phase 2 interview questions

1. **Why keep public bug data out of Git?**
   Answer: It avoids committing potentially large data, personal information, unclear licences, and unnecessary repository history.
2. **Why not evaluate against weak keyword labels?**
   Answer: Weak labels are derived from the same assumptions used for training, so they can make a model's apparent performance self-confirming.
3. **Why separate source component from gold category?**
   Answer: Source components are noisy and not the UI taxonomy, so hand review is needed to prevent category leakage and mapping bias.

## Phase 2 labelling completion

Status: initial labels generated; independent human gold review not verified

- Added `ml/src/label_gold_set.py` and `ml/tests/test_gold_labels.py`.
- Generated category and severity labels for all 300 real-report candidates using deterministic rules and overrides.
- Category distribution: UI 226, Backend 26, Database 5, Authentication 4, Performance 35, Other 4.
- Severity distribution: critical 40, major 81, moderate 141, minor 38.
- Flagged 3 ambiguous records: source IDs 565, 289, and 534.
- Validation test: 300/300 valid category and severity values.
- These labels are not independent hand-authored gold labels. Classifier scores measured against them are provisional and must not be presented as reliable generalization estimates.

## Phase 3

Status: complete, pending final validation/author approval

### Built

- Express authentication: register, login, refresh, logout, `/auth/me`, profile update.
- bcrypt password hashing and hashed rotating refresh-token records.
- Access-token middleware and role guards.
- Admin user listing, updates, and role changes.
- Team list/create/read/update and member add/remove with manager/object access checks.
- Project list/create/read/update with team membership checks.
- React login, registration, app shell, protected routes, role guards, dashboard, teams, projects, and admin pages.
- Refresh interceptor that shares one refresh attempt and retries the original request.
- MongoDB Memory Server permission tests.

### Files touched

- Server models: `server/src/models/{User,RefreshToken,Team,Project}.js`
- Server auth/config/middleware: `server/src/{config,middleware,services,routes}/`
- Server seed: `server/src/seed.js`
- Frontend: `client/src/{api,context,components,pages}/`
- Tests: `server/test/phase3.test.js`, `client/src/App.test.jsx`
- Gold labelling: `ml/src/label_gold_set.py`, `ml/tests/test_gold_labels.py`
- Progress and decisions documentation.

### Commands run

- `npm install`
- `npm run lint`
- `npm run test`
- `npm run build`
- `python ml/src/label_gold_set.py`
- `python -m pytest ml/tests`

### Test results

- Express: 6 tests passed.
- React: 1 test passed.
- Gold labelling: 3 tests passed.
- Frontend build: passed.
- Lint: passed with 1 non-blocking Fast Refresh warning.
- Server and frontend startup smoke checks remain pending until MongoDB/Docker availability is confirmed.

### Known gaps

- Seed script requires a reachable MongoDB instance.
- Docker CLI is unavailable in this environment.
- CSRF, reuse-detection, and full security hardening continue in later phases.
- The three ambiguous gold records need human review before model training.

### Phase 3 interview questions

1. **Why keep refresh tokens hashed?**
   Answer: A database breach should not expose reusable bearer credentials; hashing makes stolen rows far less useful.
2. **How is object-level authorization enforced?**
   Answer: Team and project routes inspect ownership and team membership on the server instead of relying on hidden UI controls.
3. **Why avoid parallel refresh loops?**
   Answer: A shared refresh promise ensures one token rotation and one retry cycle under concurrent 401 responses.

## Verification update

Status: Phase 2 gold-set review, MongoDB persistence, security hardening, and complete local validation executed

### Ambiguous gold records

- Source 565: Authentication / critical — login is followed by crashes on every page.
- Source 289: Database / major — cache database state differs from cache files.
- Source 534: Database / moderate — saving bookmarks changes file ownership; no confirmed data loss or complete outage is stated.
- Retained ambiguity count: 0.
- Gold validation: 300 records, 300 valid category labels, 300 valid severity labels.

### MongoDB verification

- Verified with `mongodb-memory-server` because Docker and a local `mongod` executable are unavailable.
- In-memory MongoDB connection reached `readyState=1`.
- Registration/login logic and Mongoose persistence were exercised.
- Verified counts: 4 users, 1 team, 1 project.
- Verified user, team, project, and login persistence.
- This is a real temporary MongoDB instance but not a persistent Atlas/local server.

### Security hardening

- Added origin/referer checks for authenticated cookie mutations in production.
- Added sameSite/secure cookie settings and a readable CSRF cookie plus `X-CSRF-Token` Axios headers.
- Added refresh-token family and `replacedByTokenHash` fields.
- A reused revoked refresh token revokes every unrevoked token in the family.
- Logout revokes every token in the active refresh family.
- Added tests for reuse detection and logout family invalidation.

### Validation results

- Node backend: 8 tests passed.
- React frontend: 1 test passed.
- ML/gold-set: 3 tests passed.
- Python combined smoke run: 5 tests passed.
- Frontend production build: passed.
- Node lint: passed with no warnings or errors.
- Frontend production build: passed after resolving provider/module naming.
- MongoDB verification script: passed.

### Remaining limitations

- Docker Desktop/CLI and `mongod` are not installed or unavailable on `PATH`.
- MongoDB Atlas or a persistent local MongoDB instance is needed for the seed script and production-style persistent testing.
- Human review is complete for the three previously ambiguous records; no remaining ambiguous gold records are retained.

## Phase 6

Status: complete

### Built

- FastAPI Pydantic inference schemas and internal-key authentication.
- Startup loading for category/severity artifacts and all-MiniLM-L6-v2.
- Shared `issueflow-text` preprocessing package.
- Express `/predict` and `/embed` integration with timeout and retry.
- Bug content hashes and idempotent outdated-result checks.
- BugFeature embedding persistence.
- Bug AI pending/succeeded/failed states and re-analysis endpoint.
- AI suggestion status panel and re-analysis action in the bug detail UI.

### Test results

- FastAPI: 5 tests passed.
- Express: 14 tests passed.
- Frontend: 1 test passed.
- ML: 7 tests passed.
- Lint: passed.
- Frontend production build: passed.

### Known gaps

- Clean-clone readiness requires generated or downloaded model artifacts.
- The AI service still needs Docker and persistent-artifact smoke validation.
- Priority remains rule-based.

## Phase 7

Status: retrieval and review workflow implemented; relevance evaluation pending duplicate annotations

### Built

- Extracted normalized exception, message, and top-three-frame signatures from stack traces and stored them with bug features.
- Added same-project candidate retrieval using title-weighted TF-IDF cosine and Sentence Transformer cosine; candidates are unioned and ranked with component scores and signature bonuses.
- Excluded the source bug, non-canonical duplicate reports, and rejected reports. Semantic comparisons only include matching embedding model versions.
- Added FastAPI `/similar` with internal-key authentication and NumPy cosine ranking.
- Added pre-submission duplicate checks, top-five similar-report display, manager/admin duplicate decisions, activity entries, and persisted duplicate-review outcomes.
- Added tests for ranking/signature boosts, model-version filtering, project isolation, permissions, and decision persistence.

### Validation results

- Backend: 22 tests passed, including MongoDB Memory Server retrieval and duplicate-decision scenarios.
- Frontend: 1 test passed; production build passed.
- AI service and ML: 14 tests passed.
- Monorepo lint and `git diff --check`: passed.

### Evaluation status and limitations

- The local 300-row gold set has no populated `duplicate_cluster`; the 1,000-row Mozilla training export has no `dupe_of` values; the 100-row Eclipse sample has no populated `Dupe of` values. There are therefore no verified positive pairs or hard negatives for Recall@k, MRR, threshold precision/recall/F1, or fitting the hybrid weight and threshold.
- Current hybrid settings (semantic weight `0.6`, signature bonus `0.1`, likely-duplicate threshold `0.75`) are explicit starting heuristics, not validation-fitted values. Scores are similarity signals, not probabilities.
- One local NumPy cosine-only microbenchmark ranked 1k vectors in 19.28 ms and 10k vectors in 189.24 ms. It excludes MongoDB reads, network transfer, lexical indexing, and request serialization, so it is not end-to-end query latency.
- End-to-end latency and Atlas Vector Search scale-up have not been verified. A curated, independently reviewed duplicate-pair dataset and measured deployment-like corpus are required before treating retrieval as evaluated or production-scaled.

## Phase 4

Status: complete

### Built

- Mongoose bug, counter, comment, and activity models.
- Atomic project bug keys and optimistic concurrency support.
- Server-side transition table for open-to-close and reopened/duplicate/rejected states.
- Bug create, list, detail, update, transition, assignment, comments, and activity routes.
- Server pagination, text/search filters, project/status/category/severity/priority/assignee/reporter filters.
- Object-level project access checks for bug operations.
- Duplicate-target cycle and same-project/canonical checks.
- React bug list, structured bug report form, bug detail, workflow actions, comments, and timeline.
- Demo seed data for open and assigned bugs.

### Test results

- Backend lifecycle suite: 12 tests passed.
- Frontend test suite: passed.
- Lint: passed.
- Frontend production build: passed.
- MongoDB Memory Server persistence verification remains available through `npm run verify-db`.

### Known gaps

- AI analysis and duplicate suggestions remain unimplemented until Phases 5–7.
- Assignment UI is not yet a dedicated assignee picker; server assignment API is complete.
- Full analytics and advanced UI components remain for later phases.

### Phase 4 interview questions

1. **Why implement transitions in one server-side table?**
   Answer: It gives every API request the same role and state rules and prevents invalid workflows through UI-only checks.
2. **Why use atomic counters for bug keys?**
   Answer: A database `findOneAndUpdate` increment assigns unique keys under concurrent requests without a separate key-generation service.
3. **Why include optimistic concurrency?**
   Answer: A bug version prevents stale clients from overwriting changes made after the client loaded the bug.

## Phase 5

Status: complete

### Built

- Shared text preprocessing for training and later inference.
- Weak category and severity label preparation with gold-ID exclusion.
- Majority, TF-IDF Logistic Regression, calibrated Linear SVM, Complement Naive Bayes, and embedding comparisons.
- Category/severity artifacts and metadata for the validation-selected TF-IDF models.
- Validation-selected confidence thresholds.
- Reliability plots and JSON.
- Transparent priority rule.
- Fixed 300-row gold test set separation.

### Real category result

- Calibrated Linear SVM selected by validation macro-F1: 0.500989.
- Gold test accuracy: 0.793333.
- Gold test macro-F1: 0.358904.
- Gold test weighted-F1: 0.748565.

### Real severity result

- TF-IDF Logistic Regression selected with normal labels included by validation macro-F1: 0.321261.
- Gold test accuracy: 0.526667.
- Gold test macro-F1: 0.310516.
- Gold test weighted-F1: 0.410607.
- Embedding model gold test macro-F1: 0.415410.

Excluding normal left only 202 training rows and was not selected as a reliable replacement.

### Commands run

- `python ml/src/train_evaluate.py category`
- `python ml/src/train_evaluate.py severity`
- `python ml/src/train_evaluate.py severity --exclude-normal`
- `python ml/src/evaluate_embeddings.py category`
- `python ml/src/evaluate_embeddings.py severity`
- `python ml/src/evaluate_embeddings.py severity --exclude-normal`
- `python ml/src/choose_threshold.py category`
- `python ml/src/choose_threshold.py severity`
- `python ml/src/reliability.py category`
- `python ml/src/reliability.py severity`
- `python -m pytest ml/tests`

### Test results

- ML/gold tests: 7 passed.
- No gold source ID appeared in weak category training.
- Priority rules passed focused tests.
- Preprocessing normalized markup and URLs in tests.

### Known gaps

- Rare category classes have insufficient support.
- Public-source label quality limits transferability.
- Priority remains rule-based.
- Embedding classifiers are reported but are not saved as offline artifacts.

## Phase 8

Status: implementation complete; ranking remains heuristic rather than outcome-validated

### Built

- Added `GET /api/v1/bugs/:id/recommendations`, protected by project access checks.
- Eligibility requires an active, available Developer who is a member of the project's team.
- Implemented the specified weighted score: skill match, mean top-three same-model cosine similarities to resolved bugs, log-scaled resolved category experience, and inverse priority-weighted workload.
- Added four environment-configurable weights; configured values are normalized to sum to 1.
- Added deterministic tie-breaking, top-three results, factor breakdowns, and plain-language reasons.
- Added cold-start defaults: missing skill/history/category evidence scores 0; capacity defaults to 5; missing priority counts as P2; ten resolved category bugs saturate category experience.
- Added recommendations and manager/admin assignment actions to the bug detail UI. Assignment is always an explicit manager/admin action.
- Added tests for scoring, configurable weights, history similarity, cold-start behavior, tie-breaking, team eligibility, ranking, and project access.

### Validation results

- Backend: 27 tests passed, including five Phase 8 recommendation tests with MongoDB Memory Server.
- Frontend: 1 test passed; production build passed.
- AI service and ML: 14 tests passed.
- Monorepo lint and `git diff --check`: passed.

### Known limitations

- Recommendation weights, P0-P3 workload points (4/3/2/1), and category-experience saturation at 10 are transparent heuristics, not tuned against historical assignment outcomes.
- History similarity is only computed when both the target bug and resolved developer history have stored embeddings from the same model version; otherwise that factor is zero.
- Scores are ranking signals, not probabilities. This feature does not automatically assign bugs.

### Interview questions

1. **Why use a weighted score instead of another ML model?** The factors are observable and explainable, while the repository lacks independently labelled assignment outcomes to train or validate a recommender.
2. **How does the system handle a developer with no history?** History and category experience are zero; the skill factor uses recorded skills, and remaining ranking contribution comes from workload fit.
3. **Why exclude mismatched embedding versions?** Cosine scores across different embedding spaces are not comparable; re-indexing is required when the embedding model changes.

## Phase 9

Status: implementation complete; database-backed figures and scoped access covered by tests

### Built

- Added authenticated project-scoped summary, trend, distribution, and workload endpoints under `/api/v1/analytics`.
- Summary aggregates active, resolved/closed, and duplicate bug counts for projects accessible to the caller. Admin access spans all projects; users with no accessible projects receive empty results.
- Added UTC daily created/resolved trends for a validated 7–365-day range, with missing dates filled as zero.
- Added category, severity, priority, and status distributions; missing values are grouped as `Uncategorized`.
- Added priority-weighted developer workload using the same shared active-status and P0-P3 weighting helper as recommendations. Workload includes team developers, active assigned bugs, and an unassigned count.
- Added dashboard summary cards, an Analytics page with charts and loading/error handling, and responsive navigation/styles. The analytics page is lazy-loaded to keep its chart dependencies out of the initial client bundle.
- Added MongoDB Memory Server tests for actual aggregation results, access isolation, trend range validation, and workload.

### Validation results

- Full JavaScript workspace tests: backend 29 passed; frontend 3 passed.
- AI service and ML tests: 14 passed.
- Monorepo lint and production build passed. The Analytics page is emitted as a separate client chunk.
- `git diff --check` passed.

### Known limitations

- Aggregates reflect current database state. Trends use current `resolvedAt` values and do not reconstruct historical state changes.
- Workload is a transparent priority-points/capacity indicator, not a forecast or performance measure.
- Persistent/hosted MongoDB and live full-stack deployment remain unverified; analytics integration tests use MongoDB Memory Server.
- No configurable timezone, caching, or historical analytics snapshots are provided.

### Interview questions

1. **How is analytics access controlled?** The service first resolves projects visible through team membership or ownership; aggregation queries are restricted to those project IDs, with a separate Admin-wide path.
2. **Why fill missing trend days with zero?** A continuous date series makes charting and comparison predictable even when no bugs were created or resolved on some days.
3. **What does workload mean?** It is the sum of priority points for active assignments relative to configured capacity, capped for display; it is an operational signal, not a prediction.

## Phase 10

Status: local security work and documentation complete; one upstream Python advisory is temporarily excepted; clean-clone CI result pending

### Built

- Production configuration now fails startup when the JWT access, JWT refresh, or internal API secret is missing/defaulted, shorter than 32 characters, or reused for another secret.
- Development and test environments retain their local defaults.
- Added focused tests for missing/default, short, reused, and valid production secrets.
- Restricted Developer bug updates to category/severity corrections on bugs assigned to them; strict request validation rejects unexpected update fields.
- Bug content edits trigger re-analysis; label and priority corrections preserve existing AI analysis state.
- Upgraded pytest to 9.0.3 in both Python project manifests.
- Added `npm audit` and `pip-audit` to CI and documented controls and limitations in `docs/SECURITY.md`.

### Validation results

- Backend: 33 tests passed; frontend: 3 tests passed.
- AI service and ML: 14 tests passed.
- Monorepo lint and production build passed.
- Production-config smoke check confirmed startup rejects unset development defaults.
- `npm audit`: 0 vulnerabilities.
- `pip-audit --skip-editable --ignore-vuln CVE-2026-137940`: no unexcepted vulnerabilities; one documented exception.
- Updated Python dependency install resolved pytest 9.0.3; all 14 AI/ML tests passed.

### Remaining limitations

- Pillow 13.0.0 is a transitive Matplotlib dependency with CVE-2026-137940. The fixed version named by the advisory was not available from the configured package index during validation (only Pillow 13.0.0 was listed; the 13.1.0 PyPI endpoint returned 404). CI suppresses only this advisory; update Pillow and remove the exception when a fixed release becomes available.
- Production-only cookie, TLS, CORS, and secret configuration have not been verified against a deployed service.
- Live deployment remains Phase 11 and requires a hosting target, credentials, and approval before any potentially paid resource is created.
- Model artifacts and source data remain outside Git; a clean clone can install and run tests, but cannot provide live model inference until those artifacts are supplied.

### Interview questions

1. **Why reject secrets at startup rather than silently fall back?** A production process should fail closed instead of issuing tokens or authenticating service calls with predictable development credentials.
2. **Why require different secrets?** Independent keys limit the impact of a single key being disclosed or misconfigured across trust boundaries.
3. **Why is one Python advisory temporarily excepted?** The patched Pillow release was unavailable from the configured index, and the app does not process user-supplied images or call the affected ImageMath operations; the CI exception is narrow and must be removed after upgrading.
