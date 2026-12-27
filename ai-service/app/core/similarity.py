import numpy as np


def rank_similar(query_embedding, candidates, embedding_model, limit=20):
    compatible = [
        candidate
        for candidate in candidates
        if candidate.embedding_model == embedding_model
    ]
    if not compatible:
        return []

    query = np.asarray(query_embedding, dtype=np.float32)
    matrix = np.asarray([candidate.embedding for candidate in compatible], dtype=np.float32)
    query_norm = np.linalg.norm(query)
    candidate_norms = np.linalg.norm(matrix, axis=1)
    denominators = candidate_norms * query_norm
    similarities = np.divide(
        matrix @ query,
        denominators,
        out=np.zeros(len(compatible), dtype=np.float32),
        where=denominators > 0,
    )
    order = np.argsort(-similarities, kind="stable")[:limit]
    return [
        {
            "bug_id": compatible[index].bug_id,
            "semantic_similarity": float(np.clip(similarities[index], -1, 1)),
        }
        for index in order
    ]
