import importlib.util
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "src" / "build_gold_set.py"
SPEC = importlib.util.spec_from_file_location("build_gold_set", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


def test_clean_text_removes_html_and_normalizes_urls():
    value = "<p>Crash at https://example.com/test\\nEmail a@b.com</p>"
    cleaned = MODULE.clean_text(value)

    assert "<p>" not in cleaned
    assert "<URL>" in cleaned
    assert "<EMAIL>" in cleaned
    assert "\\n" not in cleaned
