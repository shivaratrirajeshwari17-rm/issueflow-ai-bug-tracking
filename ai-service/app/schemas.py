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

