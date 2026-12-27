# Architecture and Delivery Decisions

## Phase 0 decision: monorepo-first structure

- **Choice:** Use one monorepo with separate `client`, `server`, `ai-service`, `ml`, and `docs` directories.
- **Alternatives:** Separate repositories or a single Express application with embedded frontend and ML code.
- **Reason:** It keeps service boundaries clear while preserving one reviewable portfolio repository.
- **Trade-off:** Cross-service setup and CI are more complex, but the structure directly demonstrates the three-service architecture.

## Phase 0 decision: JavaScript for React

- **Choice:** Follow the specification and implement the React frontend in JavaScript unless TypeScript is requested.
- **Alternatives:** TypeScript on the frontend.
- **Reason:** JavaScript is the explicit baseline in the master specification.
- **Trade-off:** The frontend has less static type safety than TypeScript.

## Phase 0 decision: defer exact dependency pins

- **Choice:** Capture the environment and registry versions now, but pin exact versions only after Phase 1 compatibility verification.
- **Alternatives:** Pin immediately from the latest registry responses.
- **Reason:** Current packages are live data and their cross-package compatibility must be checked before installation.
- **Trade-off:** Installation is deferred until compatibility evidence exists.

## Phase 0 decision: no paid infrastructure

- **Choice:** Use local Docker and free-tier or existing credentials only. Do not create paid resources.
- **Alternatives:** Provision paid production services during development.
- **Reason:** The specification prohibits paid deployment without approval.
- **Trade-off:** Production validation may remain blocked until credentials and free-tier constraints are known.

## Phase 1 decision: Node.js 24 LTS and Python 3.14

- **Choice:** Use Node.js 24 and Python 3.14 for local and CI environments.
- **Alternatives:** Older Node.js or Python 3.12/3.13.
- **Reason:** Both runtimes are available locally, Node.js 24 is an LTS line, and the verified PyTorch package metadata lists Python 3.14 support.
- **Trade-off:** Python 3.14 is newer and a few ecosystem packages may lag; compatibility must be verified package by package.

## Phase 1 decision: ESLint 9 compatibility

- **Choice:** Use ESLint 9.39.2 with React Hooks and the project lint configuration.
- **Alternatives:** ESLint 10 or disabling the React Hooks plugin.
- **Reason:** ESLint 10 was installed but `eslint-plugin-react-hooks@7.0.1` declared an incompatible peer range.
- **Trade-off:** ESLint 9 is not the latest major, but it resolves the verified peer dependency conflict.

## Phase 2 decision: keep gold-set files out of Git

- **Choice:** Generate source downloads and the gold-set template under `ml/data/` and ignore raw data in Git.
- **Alternatives:** Commit a small labelled CSV or commit full datasets.
- **Reason:** The specification prohibits committing datasets or large model files, and gold labels require manual review.
- **Trade-off:** A new clone must rerun source retrieval and the gold-set builder before Phase 5.

## Phase 3 decision: in-memory browser session state

- **Choice:** Keep the access token in React memory and the refresh token in an HttpOnly SameSite cookie.
- **Alternatives:** Store both tokens in localStorage or keep only server cookies.
- **Reason:** Memory reduces XSS exposure for the access token, while HttpOnly cookies protect the refresh token from JavaScript.
- **Trade-off:** A page reload requires refresh; CSRF and reuse-detection hardening continue in security phases.

## Verification decision: temporary MongoDB verification

- **Choice:** Use `mongodb-memory-server` for actual database and persistence verification until Docker or `mongod` is available.
- **Alternatives:** Claim a connection to a not-running MongoDB or require a paid Atlas instance.
- **Reason:** It gives an actual temporary MongoDB process and exercises Mongoose models without fabricating persistence.
- **Trade-off:** Data does not persist between runs and does not replace persistent/local or Atlas deployment testing.

## Phase 4 decision: server-owned lifecycle transitions

- **Choice:** Use one transition table and service method for status changes.
- **Alternatives:** Put workflow rules in controllers or hide invalid transitions only in the UI.
- **Reason:** Central rules ensure every HTTP caller receives identical authorization and 409 behavior.
- **Trade-off:** The table must be extended carefully whenever a status or role workflow changes.

## Phase 5 decision: gold set remains separate from weak training

- **Choice:** Exclude all 300 gold source IDs from weak training and evaluate on fixed hand-labelled rows once.
- **Alternatives:** Train and evaluate on the same rows or use weak labels for the test set.
- **Reason:** It prevents component/keyword mapping leakage and keeps the gold set independent.
- **Trade-off:** Training has less data and weak labels may not transfer exactly to the gold taxonomy.

## Phase 5 decision: report normal-label exclusion

- **Choice:** Compare severity with and without Bugzilla `normal` labels rather than silently treating normal as a severity.
- **Alternatives:** Map normal directly to moderate or exclude it without reporting effects.
- **Reason:** The source severity convention is noisy and exclusion materially changes training sample size.
- **Trade-off:** Excluding normal leaves too little data for a reliable replacement model.

## Phase 6 decision: shared text package

- **Choice:** Put text normalization in a separate `issueflow-text` Python package used by both training and FastAPI.
- **Alternatives:** Duplicate preprocessing or call an internal HTTP preprocessing endpoint.
- **Reason:** It prevents training/inference distribution drift and keeps preprocessing part of the offline/online contract.
- **Trade-off:** The package must be installed in both Python environments and copied into the AI Docker image.
