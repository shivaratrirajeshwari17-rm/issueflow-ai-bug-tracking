import { Bug } from "../models/Bug.js";
import { BugFeature } from "../models/BugFeature.js";
import { DuplicateDecision } from "../models/DuplicateDecision.js";
import { embedBug, extractErrorSignature, rankSemantic } from "./aiService.js";

const SEMANTIC_WEIGHT = 0.6;
const SIGNATURE_BONUS = 0.1;
const LIKELY_DUPLICATE_THRESHOLD = 0.75;
const CANDIDATE_LIMIT = 20;
const RESULT_LIMIT = 5;

function buildText(bug) {
  return [
    bug.title,
    bug.title,
    bug.title,
    bug.description,
    ...(bug.stepsToReproduce || []),
    bug.errorMessage || ""
  ].join(" ");
}

function tokens(text) {
  return (String(text || "").toLowerCase().match(/[a-z0-9_.$-]+/g) || [])
    .filter((token) => token.length > 1);
}

function normalizedSignature(signature) {
  if (signature && typeof signature === "object") return signature;
  return { exception: "", message: "", frames: [] };
}

function lexicalSimilarities(queryBug, candidates) {
  const documents = candidates.map(buildText);
  const queryTokens = tokens(buildText(queryBug));
  const documentTokens = documents.map(tokens);
  const documentFrequency = new Map();
  for (const document of documentTokens) {
    for (const term of new Set(document)) {
      documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
    }
  }
  const termWeight = (term, frequency) => (
    Math.log1p(frequency) * Math.log(1 + documents.length / (1 + (documentFrequency.get(term) || 0)))
  );
  const vectorize = (items) => {
    const frequencies = new Map();
    for (const term of items) frequencies.set(term, (frequencies.get(term) || 0) + 1);
    const vector = new Map();
    for (const [term, frequency] of frequencies) vector.set(term, termWeight(term, frequency));
    const norm = Math.sqrt([...vector.values()].reduce((sum, value) => sum + value * value, 0));
    if (norm) for (const [term, value] of vector) vector.set(term, value / norm);
    return vector;
  };
  const query = vectorize(queryTokens);
  return documentTokens.map((items) => {
    const candidate = vectorize(items);
    let score = 0;
    for (const [term, weight] of query) score += weight * (candidate.get(term) || 0);
    return Math.max(0, Math.min(1, score));
  });
}

function signatureTerms(signature) {
  const value = normalizedSignature(signature);
  return new Set(tokens([value.exception, value.message, ...(value.frames || [])].join(" ")));
}

export function scoreCandidates(queryBug, candidates, semanticScores = new Map()) {
  const lexicalScores = lexicalSimilarities(queryBug, candidates);
  const querySignature = normalizedSignature(queryBug.errorSignature);
  const queryTerms = signatureTerms(querySignature);
  return candidates.map((candidate, index) => {
    const candidateSignature = normalizedSignature(candidate.errorSignature);
    const candidateTerms = signatureTerms(candidateSignature);
    const sharedErrorTerms = [...queryTerms].filter((term) => candidateTerms.has(term)).sort();
    const matchingException = Boolean(
      querySignature.exception &&
      querySignature.exception === candidateSignature.exception
    );
    const matchingFrame = Boolean(
      querySignature.frames?.length &&
      candidateSignature.frames?.some((frame) => querySignature.frames.includes(frame))
    );
    const signatureBonus = matchingException || matchingFrame ? SIGNATURE_BONUS : 0;
    const lexical = lexicalScores[index];
    const candidateId = String(candidate.id || candidate._id);
    const hasSemanticScore = semanticScores.has(candidateId);
    const semantic = Math.max(0, Math.min(1, semanticScores.get(candidateId) || 0));
    const score = Math.max(0, Math.min(1, hasSemanticScore
      ? SEMANTIC_WEIGHT * semantic + (1 - SEMANTIC_WEIGHT) * lexical + signatureBonus
      : lexical + signatureBonus));
    return {
      bug: candidate,
      score,
      band: score >= LIKELY_DUPLICATE_THRESHOLD ? "likely_duplicate" : "related",
      scores: { semantic, lexical, signatureBonus },
      sharedErrorTerms
    };
  });
}

export async function findSimilarBugs({
  queryBug,
  projectId,
  excludeBugId,
  embedding,
  embeddingModel,
  requestId
}) {
  const filter = {
    projectId,
    status: { $nin: ["duplicate", "rejected"] },
    duplicateOfId: null
  };
  if (excludeBugId) filter._id = { $ne: excludeBugId };
  const bugs = await Bug.find(filter)
    .select("key projectId title description errorMessage stepsToReproduce status")
    .lean();
  if (!bugs.length) return [];

  const features = await BugFeature.find({
    projectId,
    bugId: { $in: bugs.map((bug) => bug._id) }
  }).select("bugId embedding embeddingModel errorSignature").lean();
  const featureByBugId = new Map(features.map((feature) => [String(feature.bugId), feature]));
  const candidates = bugs.map((bug) => ({
    ...bug,
    id: String(bug._id),
    errorSignature: featureByBugId.get(String(bug._id))?.errorSignature || {}
  }));
  const candidateFeatures = features.filter((feature) => feature.embedding?.length === 384);
  const semanticRows = embedding?.length === 384 && embeddingModel
    ? await rankSemantic(embedding, embeddingModel, candidateFeatures, requestId)
    : [];
  const semanticScores = new Map(semanticRows.map((row) => [row.bug_id, row.semantic_similarity]));
  const scored = scoreCandidates(queryBug, candidates, semanticScores);
  const lexicalTop = scored
    .filter((row) => row.scores.lexical > 0)
    .sort((left, right) => right.scores.lexical - left.scores.lexical)
    .slice(0, CANDIDATE_LIMIT);
  const semanticTop = scored
    .filter((row) => semanticScores.has(String(row.bug.id)))
    .sort((left, right) => right.scores.semantic - left.scores.semantic)
    .slice(0, CANDIDATE_LIMIT);
  const union = new Map([...lexicalTop, ...semanticTop].map((row) => [String(row.bug.id), row]));
  return [...union.values()]
    .sort((left, right) => right.score - left.score)
    .slice(0, RESULT_LIMIT)
    .map(({ bug, ...result }) => ({
      bug: {
        id: bug.id,
        key: bug.key,
        title: bug.title,
        description: bug.description,
        status: bug.status
      },
      ...result,
      score: Number(result.score.toFixed(4)),
      scores: {
        semantic: Number(result.scores.semantic.toFixed(4)),
        lexical: Number(result.scores.lexical.toFixed(4)),
        signatureBonus: result.scores.signatureBonus
      }
    }));
}

export async function similarBugsForStoredBug(bug, requestId) {
  const feature = await BugFeature.findOne({ bugId: bug.id }).lean();
  const suggestions = await findSimilarBugs({
    queryBug: {
      ...bug.toObject(),
      errorSignature: feature?.errorSignature || {}
    },
    projectId: bug.projectId,
    excludeBugId: bug.id,
    embedding: feature?.embedding,
    embeddingModel: feature?.embeddingModel,
    requestId
  });
  if (!suggestions.length) return suggestions;
  const decisions = await DuplicateDecision.find({
    sourceBugId: bug.id,
    candidateBugId: { $in: suggestions.map((item) => item.bug.id) }
  }).select("candidateBugId decision").lean();
  const decisionsByCandidate = new Map(
    decisions.map((decision) => [String(decision.candidateBugId), decision.decision])
  );
  return suggestions.map((suggestion) => ({
    ...suggestion,
    reviewDecision: decisionsByCandidate.get(suggestion.bug.id) || null
  }));
}

export async function similarBugsForDraft(bug, requestId) {
  const embedded = await embedBug(bug, requestId);
  return findSimilarBugs({
    queryBug: { ...bug, errorSignature: extractErrorSignature(bug.errorMessage) },
    projectId: bug.projectId,
    embedding: embedded.embedding,
    embeddingModel: embedded.embedding_model,
    requestId
  });
}
