from pydantic import BaseModel, Field


class PredictRequest(BaseModel):
    bug_id: str
    content_hash: str
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=10000)
    steps_to_reproduce: list[str] = Field(default_factory=list, max_length=30)
    environment: dict[str, str | int | float | bool | None] = Field(default_factory=dict)


class TaskPrediction(BaseModel):
    label: str
    confidence: float


class PredictResponse(BaseModel):
    bug_id: str
    content_hash: str
    category: TaskPrediction
    severity: TaskPrediction
    priority: TaskPrediction
    model_versions: dict[str, str]


class EmbedRequest(BaseModel):
    bug_id: str
    content_hash: str
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=10000)
    steps_to_reproduce: list[str] = Field(default_factory=list, max_length=30)


class EmbedResponse(BaseModel):
    bug_id: str
    content_hash: str
    embedding: list[float]
    embedding_model: str


class SimilarCandidate(BaseModel):
    bug_id: str
    embedding_model: str
    embedding: list[float] = Field(min_length=384, max_length=384)


class SimilarRequest(BaseModel):
    embedding_model: str
    query_embedding: list[float] = Field(min_length=384, max_length=384)
    candidates: list[SimilarCandidate] = Field(max_length=10000)
    limit: int = Field(default=20, ge=1, le=100)


class SimilarResult(BaseModel):
    bug_id: str
    semantic_similarity: float


class SimilarResponse(BaseModel):
    results: list[SimilarResult]

