import argparse
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import f1_score

from train_evaluate import load_training


ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts"
REPORTS = ROOT / "reports"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task", choices=["category", "severity"])
    args = parser.parse_args()

    artifact = ARTIFACTS / f"{args.task}-with-normal-model.joblib"
    if not artifact.exists():
        raise SystemExit(f"Missing artifact: {artifact}")
    model = joblib.load(artifact)
    training = load_training(args.task)
    split_index = int(len(training) * 0.8)
    validation = training.iloc[split_index:]

    probabilities = model.predict_proba(validation["text"].tolist())
    predictions = model.predict(validation["text"].tolist())
    confidence = probabilities.max(axis=1)
    labels = model.classes_

    candidates = []
    for threshold in np.arange(0.05, 0.96, 0.05):
        keep = confidence >= threshold
        if keep.sum() == 0:
            continue
        macro_f1 = f1_score(validation["label"].to_numpy()[keep], predictions[keep], average="macro", labels=labels, zero_division=0)
        candidates.append({
            "threshold": round(float(threshold), 2),
            "coverage": round(float(keep.mean()), 6),
            "macro_f1": round(float(macro_f1), 6),
        })
    selected = max(candidates, key=lambda item: (item["coverage"] >= 0.8, item["macro_f1"], item["coverage"]))
    selected["rule"] = "below threshold, show needs triage"
    selected["validation_rows"] = len(validation)
    selected["labels"] = labels.tolist()

    REPORTS.mkdir(parents=True, exist_ok=True)
    output = REPORTS / f"{args.task}-threshold.json"
    output.write_text(json.dumps(selected, indent=2), encoding="utf-8")
    print(json.dumps(selected, indent=2))


if __name__ == "__main__":
    main()
