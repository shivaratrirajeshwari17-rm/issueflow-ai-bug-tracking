# Phase 2 Data Audit

Status: pending; no model training has started.

## Candidate sources

| Source | Access | Licence / terms | Date checked | Notes |
|---|---|---|---|---|
| Eclipse issue report dataset (Zenodo) | Open download | CC-BY-SA 4.0 | 2026-12-27 | 100-row sample downloaded; full archive is approximately 17 GB |
| Mozilla and Eclipse Defect Tracking Dataset | Public GitHub repository | License must be confirmed before use | 2026-12-27 | Repository was accessible; over 200k reports reported, but no repository license verified |
| BugHub duplicate dataset | Public GitHub repository | License must be confirmed before use | 2026-12-27 | Duplicate-oriented Eclipse/Mozilla collections; use only after explicit license verification |
| Hugging Face GitHub Issues Dataset | Public Hugging Face dataset | MIT card label | 2026-12-27 | Labels include estimated severity/priority and may not reflect real maintainers; verify source-repository licences |
| Mozilla Bugzilla REST API | Public REST endpoint tested | Mozilla/Bugzilla terms and project rules apply | 2026-12-27 | 250 Core reports fetched for gold-candidate preparation |

## Verified checksums

- Eclipse `sample_data.csv`: MD5 `d6ec742ed9e97a9e63acffbb54257d5c`, SHA-256 `ab55c1fb029311a2b776bea1fa80e85ebfa19b29c761759b9464f17d849374c5`
- The full Eclipse archive was not downloaded because it is approximately 17 GB.

## Initial audit

The 100-row Eclipse sample has 42 columns and 100 rows.

Fields relevant to IssueFlow include:

- Summary/title
- Description
- Component/product
- Severity
- Priority
- Creation time
- Resolution and later history

The Mozilla live sample has 250 Core bug records. The gold-set builder currently uses 200 of them.

## Leakage controls

- Training text will include only title, description, reproduction text, and environment fields available at submission time.
- Comments, resolution, assignee history, history/activity logs, and later edits are excluded.
- Duplicate clusters must be assigned to a single split.
- Synthetic demo data is excluded from evaluation.

## Label-quality findings

- Eclipse `Severity` contains source labels but may include `enhancement` and other noisy values.
- Eclipse `Priority` includes values such as `P2`; noise and missing-label analysis remain pending.
- Bugzilla `normal` severity is not assumed suitable and will be tested separately.
- Priority usability remains an open model decision.
- The Hugging Face estimated GitHub severity/priority labels must not be used as gold labels without independent verification.

## Gold-set status

`ml/data/gold_set_template.csv` is intended to contain 300 real reports:

- 100 from the Zenodo Eclipse sample
- 200 from the Mozilla Core Bugzilla API

The category, severity, priority, and duplicate-cluster columns are blank until manual review. Synthetic or weak-model labels must not fill the gold set.

Generated audit result:

- 300 candidate rows
- 100 Eclipse Zenodo reports
- 200 Mozilla Core Bugzilla reports
- 0 missing titles
- 0 missing descriptions after cleaning

## Ambiguous-record review

Source IDs 565, 289, and 534 were reviewed against the title and description only.

- 565: Authentication / critical — login is followed by crashes on every page.
- 289: Database / major — cache database state and files do not match.
- 534: Database / moderate — saving bookmarks changes file ownership; no confirmed data loss or total outage is stated.
