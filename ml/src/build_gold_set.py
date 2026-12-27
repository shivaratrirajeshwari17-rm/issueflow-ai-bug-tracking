import html
import json
import re
from pathlib import Path

import pandas as pd


DATA_DIR = Path(__file__).resolve().parents[1] / "data"


def clean_text(value):
    if value is None or (isinstance(value, float) and pd.isna(value)):
        return ""
    text = html.unescape(str(value))
    text = re.sub(r"<[^>]+>", " ", text)
    text = re.sub(r"https?://\S+", "<URL>", text)
    text = re.sub(r"\b[\w.-]+@[\w.-]+\.\w+\b", "<EMAIL>", text)
    text = re.sub(r"\b\d{1,3}(?:\.\d{1,3}){3}\b", "<IP>", text)
    text = re.sub(r"[\r\n\t]+", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def build_rows():
    eclipse = pd.read_csv(DATA_DIR / "eclipse_sample_data.csv")
    eclipse_rows = []
    for _, row in eclipse.iterrows():
        eclipse_rows.append({
            "source": "eclipse-zenodo",
            "source_id": str(row["ID"]),
            "source_url": clean_text(row["Issue URL"]),
            "title": clean_text(row["Summary"]),
            "description": clean_text(row["Description"]),
            "environment": clean_text(row["Op sys"]),
            "source_component": clean_text(row["Component"]),
            "source_severity": clean_text(row["Severity"]),
            "source_priority": clean_text(row["Priority"]),
            "category": "",
            "severity": "",
            "priority": "",
            "duplicate_cluster": "",
            "labeller": "",
            "notes": ""
        })

    with open(DATA_DIR / "mozilla_core.json", "r", encoding="utf-8-sig") as handle:
        mozilla = json.load(handle)["bugs"]

    mozilla_rows = []
    for bug in mozilla[:200]:
        mozilla_rows.append({
            "source": "mozilla-bugzilla",
            "source_id": str(bug["id"]),
            "source_url": f"https://bugzilla.mozilla.org/show_bug.cgi?id={bug['id']}",
            "title": clean_text(bug.get("summary")),
            "description": clean_text(bug.get("description")),
            "environment": "",
            "source_component": clean_text(bug.get("component")),
            "source_severity": clean_text(bug.get("severity")),
            "source_priority": clean_text(bug.get("priority")),
            "category": "",
            "severity": "",
            "priority": "",
            "duplicate_cluster": "",
            "labeller": "",
            "notes": ""
        })

    return eclipse_rows + mozilla_rows


def main():
    rows = build_rows()
    if len(rows) < 300:
        raise RuntimeError(f"Expected at least 300 real reports, found {len(rows)}")
    pd.DataFrame(rows).to_csv(DATA_DIR / "gold_set_template.csv", index=False)
    print(f"Wrote {len(rows)} real reports to {DATA_DIR / 'gold_set_template.csv'}")


if __name__ == "__main__":
    main()
