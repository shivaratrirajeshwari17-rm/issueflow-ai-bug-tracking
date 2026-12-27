# Gold-Label Guideline

Use `ml/data/gold_set_template.csv` to review 300 real reports.

## Required labels

- `category`: UI, Backend, Database, Authentication, Performance, or Other
- `severity`: critical, major, moderate, or minor
- `priority`: P0, P1, P2, or P3 only if the team agrees; otherwise leave blank until the priority audit
- `duplicate_cluster`: a common identifier shared by true duplicate reports, or blank

## Label rules

1. Use only the report title, description, reproduction text, and environment.
2. Do not inspect comments, resolution, activity history, or later edits.
3. Label from the defect's main impact, not the source component name.
4. Use severity for impact and priority for urgency separately.
5. Mark uncertainty in `notes` instead of inventing a label.
6. Record the labeller in `labeller`.
7. Do not fill gold labels with the keyword rules used for weak training.

## Target balance

Use at least 300 real reports with at least some coverage of every category and severity level. Record final class counts in the audit report.
