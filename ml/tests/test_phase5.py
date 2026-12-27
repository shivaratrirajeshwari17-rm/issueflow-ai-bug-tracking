import importlib.util
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_priority_rule_critical_production_is_p0():
    module = load("priority_rule", ROOT / "src" / "priority_rule.py")
    assert module.predict_priority("critical", {"production": True}, "all", "always") == "P0"


def test_priority_rule_minor_is_p3():
    module = load("priority_rule", ROOT / "src" / "priority_rule.py")
    assert module.predict_priority("minor", {}, "one", "rare") == "P3"


def test_preprocessing_normalizes_urls_and_markup():
    spec_obj = importlib.util.spec_from_file_location("preprocess", ROOT / "src" / "preprocess.py")
    module = importlib.util.module_from_spec(spec_obj)
    spec_obj.loader.exec_module(module)
    text = module.build_text({"title": "<h1>Crash</h1>", "description": "Visit https://example.test/bug"})
    assert "<h1>" not in text
    assert "<URL>" in text


def test_gold_ids_are_not_part_of_training():
    import pandas as pd
    sys.path.insert(0, str(ROOT / "src"))
    spec_obj = importlib.util.spec_from_file_location("train_evaluate", ROOT / "src" / "train_evaluate.py")
    module = importlib.util.module_from_spec(spec_obj)
    spec_obj.loader.exec_module(module)
    gold_ids = set(pd.read_csv(ROOT / "data" / "gold_set_template.csv").source_id.astype(str))
    training = module.load_training("category")
    assert not set(training["source_id"].astype(str)).intersection(gold_ids)
