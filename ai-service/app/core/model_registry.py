import json
import os
from pathlib import Path

import joblib


class ModelRegistry:
    def __init__(self):
        self.ready = False
        self.error = None
        self.category = None
        self.severity = None
        self.embedding_model = None
        self.metadata = {}

    def load(self):
        root = Path(os.getenv("MODEL_ARTIFACT_ROOT", str(Path(__file__).resolve().parents[3] / "ml" / "artifacts")))
        category_path = root / "category-with-normal-model.joblib"
        severity_path = root / "severity-with-normal-model.joblib"
        category_metadata = root / "category-with-normal-metadata.json"
        severity_metadata = root / "severity-with-normal-metadata.json"

        if not category_path.exists() or not severity_path.exists():
            self.error = "Required classification artifacts are missing"
            self.ready = False
            return
        self.category = joblib.load(category_path)
        self.severity = joblib.load(severity_path)
        if category_metadata.exists():
            self.metadata["category"] = json.loads(category_metadata.read_text(encoding="utf-8"))
        if severity_metadata.exists():
            self.metadata["severity"] = json.loads(severity_metadata.read_text(encoding="utf-8"))

        try:
            from sentence_transformers import SentenceTransformer
            self.embedding_model = SentenceTransformer("all-MiniLM-L6-v2")
        except Exception as error:
            self.error = f"Embedding model failed to load: {error}"
            self.ready = False
            return
        self.ready = True
        self.error = None


registry = ModelRegistry()
