import argparse
import json
import time
from pathlib import Path

import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score

from preprocess import build_text
from train_evaluate import load_training


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
REPORTS = ROOT / "reports"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task", choices=["category", "severity"])
    parser.add_argument("--exclude-normal", action="store_true")
    args = parser.parse_args()

    try:
        from sentence_transformers import SentenceTransformer
    except ImportError as error:
        raise SystemExit(f"Sentence Transformers unavailable: {error}") from error

    training = load_training(args.task)
    if args.task == "severity" and args.exclude_normal:
        training = training[training["source_severity"].str.lower() != "normal"]
    split_index = int(len(training) * 0.8)
    train = training.iloc[:split_index]
    validation = training.iloc[split_index:]

    gold = pd.read_csv(DATA / "gold_set_template.csv")
    gold["text"] = gold.apply(build_text, axis=1)

    model_name = "all-MiniLM-L6-v2"
    encoder = SentenceTransformer(model_name)
    train_embeddings = encoder.encode(train["text"].tolist(), normalize_embeddings=True, show_progress_bar=True)
    validation_embeddings = encoder.encode(validation["text"].tolist(), normalize_embeddings=True, show_progress_bar=True)
    test_embeddings = encoder.encode(gold["text"].tolist(), normalize_embeddings=True, show_progress_bar=True)

    classifier = LogisticRegression(max_iter=1000, class_weight="balanced")
    started = time.perf_counter()
    classifier.fit(train_embeddings, train["label"])
    fit_ms = (time.perf_counter() - started) * 1000
    validation_predictions = classifier.predict(validation_embeddings)
    test_predictions = classifier.predict(test_embeddings)
    labels = sorted(set(train["label"].unique()).union(set(gold[args.task].unique())))
    report = classification_report(gold[args.task], test_predictions, labels=labels, output_dict=True, zero_division=0)

    result = {
        "name": "sentence-embeddings-logistic-regression",
        "model": model_name,
        "embedding_dimensions": int(train_embeddings.shape[1]),
        "fit_ms": round(fit_ms, 2),
        "validation_macro_f1": round(f1_score(validation["label"], validation_predictions, average="macro", zero_division=0), 6),
        "test_accuracy": round(accuracy_score(gold[args.task], test_predictions), 6),
        "test_macro_f1": round(f1_score(gold[args.task], test_predictions, average="macro", zero_division=0), 6),
        "test_weighted_f1": round(f1_score(gold[args.task], test_predictions, average="weighted", zero_division=0), 6),
        "per_class": {label: report.get(label, {}) for label in labels},
        "confusion_matrix": confusion_matrix(gold[args.task], test_predictions, labels=labels).tolist(),
    }
    REPORTS.mkdir(parents=True, exist_ok=True)
    suffix = "-no-normal" if args.exclude_normal else "-with-normal"
    output = REPORTS / f"{args.task}{suffix}-embeddings.json"
    output.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
