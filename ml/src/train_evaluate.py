import argparse
import hashlib
import json
import platform
import sys
import time
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.calibration import CalibratedClassifierCV
from sklearn.dummy import DummyClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.pipeline import FeatureUnion, Pipeline
from sklearn.svm import LinearSVC

from preprocess import build_text, clean_text


ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
ARTIFACTS = ROOT / "artifacts"
REPORTS = ROOT / "reports"


def weak_category(row):
    text = f"{clean_text(row.get('title', row.get('summary', '')))} {clean_text(row.get('description', ''))}".lower()
    component = clean_text(row.get("source_component", row.get("component", ""))).lower()
    if any(term in text for term in ("login", "password", "credential", "authentication", "authorization")):
        return "Authentication"
    if any(term in text for term in ("database", " cache ", "cache ", "bookmark", "storage", "persistence", "sql")):
        return "Database"
    if any(term in text for term in ("hang", "100% cpu", "slow ", "memory leak", "performance", "freeze", "too long")):
        return "Performance"
    if component.startswith(("layout", "css", "dom:", "dom", "graphics", "xul")):
        return "UI"
    if "internationalization" in component or "editor" in component or "selection" in component:
        return "UI"
    if any(term in text for term in ("display", "render", "dialog", "menu", "button", "icon", "widget", "font", "html", "console")):
        return "UI"
    if component in {"cdt-other", "cdt-releng"}:
        return "Other"
    return "Backend"


def weak_severity(row):
    source = clean_text(row.get("source_severity", row.get("severity", ""))).lower()
    if source == "critical":
        return "critical"
    if source == "major":
        return "major"
    if source in {"normal", "enhancement"}:
        return "moderate"
    if source in {"minor", "trivial"}:
        return "minor"
    return None


def load_training(task):
    gold = pd.read_csv(DATA / "gold_set_template.csv")
    gold_ids = set(gold["source_id"].astype(str))

    rows = []
    with open(DATA / "mozilla_core_training.json", "r", encoding="utf-8-sig") as handle:
        payload = json.load(handle)
    for bug in payload["bugs"]:
        if str(bug["id"]) in gold_ids:
            continue
        row = {
            "source_id": str(bug["id"]),
            "title": bug.get("summary", ""),
            "description": bug.get("description", ""),
            "creation_time": bug.get("creation_time", ""),
            "source_component": bug.get("component", ""),
            "source_severity": bug.get("severity", ""),
        }
        label = weak_category(row) if task == "category" else weak_severity(row)
        if label:
            row["label"] = label
            rows.append(row)

    eclipse = pd.read_csv(DATA / "eclipse_sample_data.csv")
    for _, source in eclipse.iterrows():
        if str(source["ID"]) in gold_ids:
            continue
        row = {
            "source_id": str(source["ID"]),
            "title": source["Summary"],
            "description": source["Description"],
            "creation_time": source["Creation time"],
            "source_component": source["Component"],
            "source_severity": source["Severity"],
        }
        label = weak_category(row) if task == "category" else weak_severity(row)
        if label:
            row["label"] = label
            rows.append(row)

    frame = pd.DataFrame(rows)
    frame["text"] = frame.apply(build_text, axis=1)
    frame = frame.sort_values("creation_time", kind="stable")
    return frame


def tfidf_features():
    return FeatureUnion([
        ("word", TfidfVectorizer(analyzer="word", ngram_range=(1, 2), sublinear_tf=True, max_features=50000)),
        ("char", TfidfVectorizer(analyzer="char", ngram_range=(3, 5), sublinear_tf=True, max_features=50000)),
    ])


def evaluate_model(name, model, x_train, y_train, x_validation, y_validation, x_test, y_test, labels):
    started = time.perf_counter()
    model.fit(x_train, y_train)
    latency_ms = (time.perf_counter() - started) * 1000
    validation_predictions = model.predict(x_validation)
    test_predictions = model.predict(x_test)
    report = classification_report(y_test, test_predictions, labels=labels, output_dict=True, zero_division=0)
    return {
        "name": name,
        "fit_ms": round(latency_ms, 2),
        "validation_macro_f1": round(f1_score(y_validation, validation_predictions, average="macro", zero_division=0), 6),
        "test_accuracy": round(accuracy_score(y_test, test_predictions), 6),
        "test_macro_f1": round(f1_score(y_test, test_predictions, average="macro", zero_division=0), 6),
        "test_weighted_f1": round(f1_score(y_test, test_predictions, average="weighted", zero_division=0), 6),
        "per_class": {label: report.get(label, {}) for label in labels},
        "confusion_matrix": confusion_matrix(y_test, test_predictions, labels=labels).tolist(),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task", choices=["category", "severity"])
    parser.add_argument("--exclude-normal", action="store_true")
    args = parser.parse_args()

    training = load_training(args.task)
    if args.task == "severity" and args.exclude_normal:
        training = training[training["source_severity"].str.lower() != "normal"]

    split_index = int(len(training) * 0.8)
    validation_train = training.iloc[:split_index]
    validation = training.iloc[split_index:]

    gold = pd.read_csv(DATA / "gold_set_template.csv")
    gold = gold[gold["title"].fillna("").ne("") & gold["description"].fillna("").ne("")]
    gold["text"] = gold.apply(build_text, axis=1)
    test_label = args.task

    x_train = validation_train["text"]
    y_train = validation_train["label"]
    x_validation = validation["text"]
    y_validation = validation["label"]
    x_test = gold["text"]
    y_test = gold[test_label]

    labels = sorted(set(y_train.unique()).union(set(y_validation.unique())).union(set(y_test.unique())))
    results = []
    results.append(evaluate_model(
        "majority",
        DummyClassifier(strategy="most_frequent"),
        x_train, y_train, x_validation, y_validation, x_test, y_test, labels
    ))
    results.append(evaluate_model(
        "tfidf-logistic-regression",
        Pipeline([("features", tfidf_features()), ("classifier", LogisticRegression(max_iter=1000, class_weight="balanced"))]),
        x_train, y_train, x_validation, y_validation, x_test, y_test, labels
    ))
    results.append(evaluate_model(
        "tfidf-linear-svm-calibrated",
        Pipeline([("features", tfidf_features()), ("classifier", CalibratedClassifierCV(LinearSVC(class_weight="balanced")))]),
        x_train, y_train, x_validation, y_validation, x_test, y_test, labels
    ))
    results.append(evaluate_model(
        "tfidf-complement-naive-bayes",
        Pipeline([("features", tfidf_features()), ("classifier", __import__("sklearn.naive_bayes", fromlist=["ComplementNB"]).ComplementNB())]),
        x_train, y_train, x_validation, y_validation, x_test, y_test, labels
    ))

    suffix = "-no-normal" if args.exclude_normal else "-with-normal"
    ARTIFACTS.mkdir(parents=True, exist_ok=True)
    REPORTS.mkdir(parents=True, exist_ok=True)
    best = max(results, key=lambda item: item["validation_macro_f1"])
    source_hash = hashlib.sha256(pd.util.hash_pandas_object(training, index=True).values).hexdigest()

    report = {
        "task": args.task,
        "exclude_normal": args.exclude_normal,
        "training_rows": len(training),
        "validation_rows": len(validation),
        "gold_test_rows": len(gold),
        "labels": labels,
        "class_distribution_training": training["label"].value_counts().to_dict(),
        "class_distribution_gold_test": y_test.value_counts().to_dict(),
        "results": results,
        "selected_by_validation_macro_f1": best["name"],
        "python": platform.python_version(),
        "sklearn": sklearn.__version__,
        "data_hash": source_hash,
    }
    report_path = REPORTS / f"{args.task}{suffix}-report.json"
    report_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))

    selected_name = best["name"]
    for name, model in [
        ("majority", DummyClassifier(strategy="most_frequent")),
        ("tfidf-logistic-regression", Pipeline([("features", tfidf_features()), ("classifier", LogisticRegression(max_iter=1000, class_weight="balanced"))])),
        ("tfidf-linear-svm-calibrated", Pipeline([("features", tfidf_features()), ("classifier", CalibratedClassifierCV(LinearSVC(class_weight="balanced")))])),
        ("tfidf-complement-naive-bayes", __import__("sklearn.naive_bayes", fromlist=["ComplementNB"]).ComplementNB()),
    ]:
        if name == selected_name:
            model.fit(training["text"], training["label"])
            if name == "tfidf-complement-naive-bayes":
                model_pipeline = Pipeline([("features", tfidf_features()), ("classifier", __import__("sklearn.naive_bayes", fromlist=["ComplementNB"]).ComplementNB())])
                model_pipeline.fit(training["text"], training["label"])
                model = model_pipeline
            artifact = ARTIFACTS / f"{args.task}{suffix}-model.joblib"
            joblib.dump(model, artifact)
            metadata = {
                "version": "phase5-v1",
                "task": args.task,
                "model": name,
                "artifact_sha256": hashlib.sha256(artifact.read_bytes()).hexdigest(),
                "data_hash": source_hash,
                "metrics": best,
                "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
            }
            (ARTIFACTS / f"{args.task}{suffix}-metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
            break


if __name__ == "__main__":
    main()
