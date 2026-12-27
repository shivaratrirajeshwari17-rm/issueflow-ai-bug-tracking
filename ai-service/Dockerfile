FROM python:3.14-slim
WORKDIR /app
COPY ai-service/pyproject.toml ./
COPY ai-service/app ./app
COPY ml/artifacts ./ml/artifacts
COPY shared_text ./shared_text
RUN python -m pip install --upgrade pip && pip install ./shared_text && pip install .
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
