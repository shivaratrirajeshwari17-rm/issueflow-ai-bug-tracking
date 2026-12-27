# Phase 5: Classification and Severity Results

## Method

The 300-row gold set was used only as a fixed test set. Training candidates were excluded when their source ID appeared in the gold set.

Category training rows:

- Majority baseline
- TF-IDF word/character features with Logistic Regression
- TF-IDF with calibrated Linear SVM
- TF-IDF with Complement Naive Bayes
- all-MiniLM-L6-v2 embeddings with Logistic Regression

Severity was evaluated with normal labels included and with normal labels excluded.

## Category results

Training: 800 rows. Validation: 160 rows. Gold test: 300 rows.

| Model | Validation macro-F1 | Test accuracy | Test macro-F1 | Test weighted-F1 |
|---|---:|---:|---:|---:|
| Majority | 0.184512 | 0.753333 | 0.143219 | 0.647351 |
| TF-IDF Logistic Regression | 0.298331 | 0.813333 | 0.262170 | 0.754324 |
| TF-IDF calibrated Linear SVM | 0.500989 | 0.793333 | 0.358904 | 0.748565 |
| TF-IDF Complement Naive Bayes | 0.184512 | 0.753333 | 0.143219 | 0.647351 |
| Embeddings + Logistic Regression | 0.381803 | 0.553333 | 0.318122 | 0.611736 |

The calibrated Linear SVM was selected by validation macro-F1. It detects Authentication in half of gold cases but performs poorly or zero for rare Backend, Database, and Other classes. The majority baseline has 75.3% test accuracy because UI dominates; it is therefore not a useful macro-quality result.

## Severity results, normal included

Training: 797 rows. Validation: 160 rows. Gold test: 300 rows.

| Model | Validation macro-F1 | Test accuracy | Test macro-F1 | Test weighted-F1 |
|---|---:|---:|---:|---:|
| Majority | 0.212230 | 0.473333 | 0.160633 | 0.304133 |
| TF-IDF Logistic Regression | 0.321261 | 0.526667 | 0.310516 | 0.410607 |
| TF-IDF calibrated Linear SVM | 0.283136 | 0.500000 | 0.246083 | 0.356525 |
| TF-IDF Complement Naive Bayes | 0.267234 | 0.506667 | 0.264199 | 0.366508 |
| Embeddings + Logistic Regression | 0.373672 | 0.453333 | 0.415410 | 0.448391 |

TF-IDF Logistic Regression had the best validation macro-F1 in this run. Embedding quality was stronger on the gold test macro-F1 but was not selected by the validation report.

## Severity excluding normal

Excluding normal labels left only 202 training rows, because normal heavily dominated the source data. It is not a reliable no-normal training option at this scale.

The no-normal run reached validation macro-F1 0.324746 for calibrated SVM, but test macro-F1 0.224321. This is worse overall and must not be presented as a production replacement.

## Thresholds

- Category threshold: 0.05, validation coverage 100%.
- Severity threshold: 0.55, validation coverage 86.875%.

Below the threshold, the UI should display `needs triage`.

## Priority

Real priority usability could not be established from the 300-row gold set because priority labels are blank. Priority therefore remains a transparent rule, not an ML model.

The rule uses predicted severity, production environment, affected users, and reproducibility.

## Limitations

- Gold test data is small and heavily UI/moderate dominated.
- Training labels are weak mappings and may encode component or author conventions.
- Rare categories have insufficient support.
- The test set is fixed, but source coverage and transferability remain limited.
- all-MiniLM-L6-v2 models were evaluated but not saved as classifier artifacts.
