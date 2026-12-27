import argparse
import json
from pathlib import Path

import joblib
import matplotlib.pyplot as plt
import numpy as np
from sklearn.calibration import calibration_curve

from train_evaluate import load_training


ROOT = Path(__file__).resolve().parents[1]
ARTIFACTS = ROOT / "artifacts"
REPORTS = ROOT / "reports"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("task", choices=["category", "severity"])
    args = parser.parse_args()

    model = joblib.load(ARTIFACTS / f"{args.task}-with-normal-model.joblib")
    training = load_training(args.task)
    split_index = int(len(training) * 0.8)
    validation = training.iloc[split_index:]
    probabilities = model.predict_proba(validation["text"].tolist())

    fig, axis = plt.subplots(figsize=(8, 6))
    output = {"task": args.task, "classes": []}
    for index, label in enumerate(model.classes_):
        truth = (validation["label"].to_numpy() == label).astype(int)
        mean_predicted, fraction_positive = calibration_curve(truth, probabilities[:, index], n_bins=10, strategy="uniform")
        axis.plot(mean_predicted, fraction_positive, marker="o", label=str(label))
        output["classes"].append({
            "label": str(label),
            "mean_predicted": mean_predicted.tolist(),
            "fraction_positive": fraction_positive.tolist()
        })
    axis.plot([0, 1], [0, 1], linestyle="--", color="gray", label="perfect calibration")
    axis.set_xlabel("Mean predicted probability")
    axis.set_ylabel("Fraction of positives")
    axis.set_title(f"{args.task.title()} reliability")
    axis.legend()
    fig.tight_layout()
    REPORTS.mkdir(parents=True, exist_ok=True)
    fig.savefig(REPORTS / f"{args.task}-reliability.png", dpi=150)
    (REPORTS / f"{args.task}-reliability.json").write_text(json.dumps(output, indent=2), encoding="utf-8")
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
