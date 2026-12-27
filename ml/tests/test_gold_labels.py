import pandas as pd


GOLD_PATH = "ml/data/gold_set_template.csv"
CATEGORIES = {"UI", "Backend", "Database", "Authentication", "Performance", "Other"}
SEVERITIES = {"critical", "major", "moderate", "minor"}


def test_gold_set_is_complete():
    frame = pd.read_csv(GOLD_PATH)

    assert len(frame) == 300
    assert frame["category"].notna().all()
    assert frame["severity"].notna().all()
    assert frame["category"].map(lambda value: value in CATEGORIES).all()
    assert frame["severity"].map(lambda value: value in SEVERITIES).all()
    assert set(frame["category"].unique()) == CATEGORIES
    reviewed = frame.set_index("source_id")
    assert reviewed.loc[565, "category"] == "Authentication"
    assert reviewed.loc[565, "severity"] == "critical"
    assert reviewed.loc[289, "category"] == "Database"
    assert reviewed.loc[289, "severity"] == "major"
    assert reviewed.loc[534, "category"] == "Database"
    assert reviewed.loc[534, "severity"] == "moderate"
