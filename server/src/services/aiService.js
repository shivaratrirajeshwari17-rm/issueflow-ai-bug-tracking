import crypto from "crypto";
import { env } from "../config/env.js";
import { Bug } from "../models/Bug.js";
import { BugFeature } from "../models/BugFeature.js";

export function bugContentHash(bug) {
  const text = JSON.stringify({
    title: bug.title,
    description: bug.description,
    errorMessage: bug.errorMessage || "",
    stepsToReproduce: bug.stepsToReproduce || [],
    expected: bug.expected || "",
    actual: bug.actual || "",
    environment: bug.environment || {}
  });
  return crypto.createHash("sha256").update(text).digest("hex");
}

async function postJson(path, body, requestId) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const response = await fetch(`${env.aiServiceUrl}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Internal-Key": env.internalApiKey,
          "X-Request-ID": requestId
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      if (!response.ok) throw new Error(`AI service returned ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError;
}

export async function analyzeBug(bug, requestId) {
  const contentHash = bugContentHash(bug);
  const current = await Bug.findById(bug.id);
  if (!current || current.contentHash !== contentHash) return { ignored: true, contentHash };
  await Bug.updateOne(
    { _id: bug.id, contentHash },
    { $set: { "ai.status": "pending", analysisRequestId: requestId } }
  );

  const base = {
    bug_id: String(bug.id),
    content_hash: contentHash,
    title: bug.title,
    description: bug.description,
    steps_to_reproduce: bug.stepsToReproduce || [],
  };
  try {
    const [prediction, embedding] = await Promise.all([
      postJson("/predict", { ...base, environment: bug.environment || {} }, requestId),
      postJson("/embed", base, requestId)
    ]);
    const current = await Bug.findById(bug.id);
    if (!current || current.contentHash !== contentHash) return { ignored: true, contentHash };
    const aiUpdate = {
      "ai.status": "succeeded",
      "ai.category": prediction.category.label,
      "ai.severity": prediction.severity.label,
      "ai.priority": prediction.priority.label,
      "ai.confidences.category": prediction.category.confidence,
      "ai.confidences.severity": prediction.severity.confidence,
      "ai.confidences.priority": prediction.priority.confidence,
      "ai.modelVersions.category": prediction.model_versions.category,
      "ai.modelVersions.severity": prediction.model_versions.severity,
      "ai.modelVersions.priority": prediction.model_versions.priority,
      analysisRequestId: requestId
    };
    if (prediction.category.confidence >= 0.05) aiUpdate.category = prediction.category.label;
    if (prediction.severity.confidence >= 0.55) aiUpdate.severity = prediction.severity.label;
    if (prediction.priority.confidence >= 0.55) aiUpdate.priority = prediction.priority.label;
    await Bug.updateOne(
      { _id: bug.id, contentHash },
      { $set: aiUpdate }
    );
    await BugFeature.findOneAndUpdate(
      { bugId: bug.id },
      {
        bugId: bug.id,
        projectId: bug.projectId,
        embedding: embedding.embedding,
        embeddingModel: embedding.embedding_model,
        errorSignature: "",
        contentHash
      },
      { upsert: true, returnDocument: "after" }
    );
    return { succeeded: true, contentHash };
  } catch (error) {
    await Bug.updateOne(
      { _id: bug.id, contentHash },
      { $set: { "ai.status": "failed", analysisRequestId: requestId } }
    );
    return { succeeded: false, contentHash, error: error.message };
  }
}
