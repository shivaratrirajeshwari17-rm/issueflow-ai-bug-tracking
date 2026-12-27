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
