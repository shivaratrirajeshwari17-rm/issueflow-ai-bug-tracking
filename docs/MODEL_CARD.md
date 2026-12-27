# IssueFlow Model Card

## Intended use

IssueFlow uses classical ML and Sentence Transformer embeddings to suggest:

- Bug category
- Severity
- Priority

Priority is rule-based unless later evidence establishes usable source labels.

AI outputs are suggestions only. Authorized users can review, override, and record feedback.

## Data

Training candidates came from public Mozilla and Eclipse bug data. The fixed 300-row gold test set was hand-label-ready and contains real Eclipse and Mozilla reports. Gold IDs were excluded from weak training.

Synthetic demo data is never used for evaluation.

The public Bug data may not transfer to a team's private reporting conventions.

## Tasks

Category labels:

- UI
- Backend
- Database
- Authentication
- Performance
- Other

Severity labels:

- critical
- major
- moderate
- minor

## Metrics

See `docs/PHASE5_RESULTS.md` and `ml/reports/`.

The reported results are real runs, not target promises.

## Failure cases

- UI over-prediction under rare-class imbalance
- Weak component-to-category mappings
- No-normal severity training data is too small
- Similar-looking reports across categories
- Source language and old Bugzilla conventions may not match modern teams

## Calibration and confidence

The calibrated Linear SVM is used for category confidence. Severity uses TF-IDF Logistic Regression for the normal-included validation winner. Below-task thresholds route predictions to `needs triage`.

## Bias and transfer

Public open-source issue data overrepresents open-source components and may underrepresent enterprise authentication, database, and performance scenarios. Source maintainers may have inconsistent severity conventions.
