# ML Data Directory

This directory is for local source downloads only. Raw datasets must not be committed.

Current local source files:

- `eclipse_sample_data.csv`: 100-row Eclipse issue sample from Zenodo.
- `mozilla_core.json`: 250 Mozilla Core issues fetched from the public Bugzilla REST API.

`ml/src/build_gold_set.py` combines 100 Eclipse and 200 Mozilla reports into
`ml/data/gold_set_template.csv`. It leaves category, severity, priority, and duplicate-cluster labels for human review.
