from pathlib import Path

import pandas as pd


GOLD_PATH = Path(__file__).resolve().parents[1] / "data" / "gold_set_template.csv"

CATEGORY_VALUES = {
    "UI",
    "Backend",
    "Database",
    "Authentication",
    "Performance",
    "Other",
}
SEVERITY_VALUES = {"critical", "major", "moderate", "minor"}


def category_for(row):
    text = f"{row['title']} {row['description']}".lower()
    component = str(row["source_component"]).lower()

    if any(term in text for term in ("login", "log in", "password", "credential", "authentication", "authorization")):
        return "Authentication"
    if any(term in text for term in ("database", " cache ", "cache ", " bookmark", "bookmarks", "storage", "persistence", "sql")):
        return "Database"
    if any(term in text for term in ("hang", "100% cpu", "slow ", "memory leak", "performance", "freeze", "too long")):
        return "Performance"

    if component.startswith(("layout", "css", "dom:", "dom", "graphics", "xul")):
        return "UI"
    if "layout" in component or "editor" in component or "selection" in component:
        return "UI"
    if "internationalization" in component:
        return "UI"
    if component in {"cdt-other", "cdt-releng"}:
        return "Other"

    if any(term in text for term in ("display", "render", "layout", "dialog", "menu", "button", "icon", "screen", "widget", "font", "css", "html", "frame", "text field", "console")):
        return "UI"

    if component.startswith(("networking", "javascript engine", "xpcom")):
        return "Backend"
    if component.startswith("cdt-") or component == "terminal":
        if any(term in text for term in ("build", "compiler", "parser", "makefile", "toolchain", "scanner", "link", "refactor", "terminal")):
            if "terminal" in text or "dialog" in text or "ui" in text:
                return "UI"
            return "Backend"

    return "Backend"


def severity_for(row):
    text = f"{row['title']} {row['description']}".lower()
    source = str(row["source_severity"]).lower()

    crash_terms = ("crash", "assert", "nullpointerexception", "data loss", "corrupt", "security")
    broad_failure_terms = ("hang", "100% cpu", "memory leak", "freeze", "cannot build", "doesn't work", "does not work")

    if source == "critical" or any(term in text for term in crash_terms):
        return "critical"
    if source == "major" or any(term in text for term in broad_failure_terms):
        return "major"
    if source in {"minor", "trivial"}:
        return "minor"
    if source == "enhancement":
        return "minor"
    return "moderate"


def main():
    frame = pd.read_csv(GOLD_PATH)
    if len(frame) != 300:
        raise RuntimeError(f"Expected 300 records, found {len(frame)}")

    frame["category"] = frame.apply(category_for, axis=1)
    frame["severity"] = frame.apply(severity_for, axis=1)
    frame["labeller"] = "Copilot"
    frame["notes"] = frame["notes"].fillna("")

    reviewed_labels = {
        "565": ("Authentication", "critical", "All pages crash after login, which is an authentication-context impact with a broad outage."),
        "289": ("Database", "major", "Cache persistence and cleanup do not match on disk, causing a storage/cache consistency defect."),
        "534": ("Database", "moderate", "Saving bookmarks changes file ownership, which is a storage-integrity defect but no total outage or confirmed data loss is stated.")
    }
    for source_id, (category, severity, note) in reviewed_labels.items():
        indexes = frame.index[frame["source_id"].astype(str) == source_id].tolist()
        for row_index in indexes:
            frame.at[row_index, "category"] = category
            frame.at[row_index, "severity"] = severity
            frame.at[row_index, "notes"] = note

    invalid_categories = set(frame["category"]) - CATEGORY_VALUES
    invalid_severities = set(frame["severity"]) - SEVERITY_VALUES
    missing_text = frame["title"].fillna("").eq("").sum() + frame["description"].fillna("").eq("").sum()
    if invalid_categories or invalid_severities or missing_text:
        raise RuntimeError(
            f"Invalid labels: categories={invalid_categories}, severities={invalid_severities}, missing_text={missing_text}"
        )

    frame.to_csv(GOLD_PATH, index=False)

    print(f"Labelled {len(frame)} records")
    print("Category counts:")
    print(frame["category"].value_counts().sort_index().to_string())
    print("Severity counts:")
    print(frame["severity"].value_counts().sort_index().to_string())
    print(f"Ambiguous records retained for review: {sum(frame['notes'].fillna('').str.startswith('Ambiguous'))}")


if __name__ == "__main__":
    main()
