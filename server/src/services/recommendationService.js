import { Bug } from "../models/Bug.js";
import { BugFeature } from "../models/BugFeature.js";
import { Project } from "../models/Project.js";
import { Team } from "../models/Team.js";
import { User } from "../models/User.js";

const DEFAULT_WEIGHTS = {
  skillMatch: 0.35,
  historySimilarity: 0.25,
  categoryExperience: 0.15,
  workloadFit: 0.25
};
const WEIGHT_ENVIRONMENT_KEYS = {
  skillMatch: "RECOMMENDATION_WEIGHT_SKILL_MATCH",
  historySimilarity: "RECOMMENDATION_WEIGHT_HISTORY_SIMILARITY",
  categoryExperience: "RECOMMENDATION_WEIGHT_CATEGORY_EXPERIENCE",
  workloadFit: "RECOMMENDATION_WEIGHT_WORKLOAD"
};
const RESOLVED_STATUSES = ["resolved", "closed"];
const OPEN_STATUSES = ["open", "triaged", "assigned", "in_progress", "in_review", "reopened"];
const PRIORITY_POINTS = { P0: 4, P1: 3, P2: 2, P3: 1 };
const CATEGORY_EXPERIENCE_SATURATION = 10;

export function getRecommendationWeights(environment = process.env) {
  const weights = {};
  for (const [factor, key] of Object.entries(WEIGHT_ENVIRONMENT_KEYS)) {
    const raw = environment[key];
    const value = raw === undefined ? DEFAULT_WEIGHTS[factor] : Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      throw {
        status: 500,
        code: "INVALID_RECOMMENDATION_CONFIG",
        message: `${key} must be a non-negative number`
      };
    }
    weights[factor] = value;
  }
  const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) {
    throw {
      status: 500,
      code: "INVALID_RECOMMENDATION_CONFIG",
      message: "At least one recommendation weight must be greater than zero"
    };
  }
  return Object.fromEntries(
    Object.entries(weights).map(([factor, weight]) => [factor, weight / total])
  );
}

function cosineSimilarity(left, right) {
  if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length || !left.length) return null;
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let index = 0; index < left.length; index += 1) {
    const leftValue = left[index];
    const rightValue = right[index];
    if (!Number.isFinite(leftValue) || !Number.isFinite(rightValue)) return null;
    dot += leftValue * rightValue;
    leftNorm += leftValue * leftValue;
    rightNorm += rightValue * rightValue;
  }
  if (!leftNorm || !rightNorm) return null;
  return Math.max(0, Math.min(1, dot / Math.sqrt(leftNorm * rightNorm)));
}

export function meanTopHistorySimilarity(queryFeature, historyFeatures) {
  if (!queryFeature?.embedding?.length || !queryFeature.embeddingModel) return 0;
  const similarities = historyFeatures
    .filter((feature) => feature?.embeddingModel === queryFeature.embeddingModel)
    .map((feature) => cosineSimilarity(queryFeature.embedding, feature.embedding))
    .filter((score) => score !== null)
    .sort((left, right) => right - left)
    .slice(0, 3);
  return similarities.length
    ? similarities.reduce((sum, score) => sum + score, 0) / similarities.length
    : 0;
}

export function categoryExperience(resolvedCategoryCount) {
  const count = Math.max(0, Number(resolvedCategoryCount) || 0);
  return Math.min(1, Math.log1p(count) / Math.log1p(CATEGORY_EXPERIENCE_SATURATION));
}

export function scoreDeveloper({
  developer,
  category,
  historySimilarity,
  comparableHistoryCount = 0,
  resolvedCategoryCount,
  workloadPoints,
  weights
}) {
  const skillLevel = category
    ? Math.max(0, ...(developer.skills || [])
      .filter((skill) => skill.category === category)
      .map((skill) => skill.level))
    : 0;
  const skillMatch = skillLevel / 5;
  const history = Math.max(0, Math.min(1, historySimilarity));
  const experience = categoryExperience(resolvedCategoryCount);
  const capacity = Math.max(1, Number(developer.capacity) || 5);
  const workloadRatio = Math.max(0, Math.min(1, workloadPoints / capacity));
  const workloadFit = 1 - workloadRatio;
  const score =
    weights.skillMatch * skillMatch +
    weights.historySimilarity * history +
    weights.categoryExperience * experience +
    weights.workloadFit * workloadFit;
  const experienceText = resolvedCategoryCount
    ? `${resolvedCategoryCount} resolved ${category} bug${resolvedCategoryCount === 1 ? "" : "s"}`
    : `no recorded resolved ${category || "category-specific"} bugs`;
  const skillText = category
    ? (skillLevel ? `${category} skill level ${skillLevel}/5` : `no recorded ${category} skill rating`)
    : "no bug category is available for skill matching";
  const historyText = history
    ? `${Math.round(history * 100)}% similarity to resolved-bug history`
    : comparableHistoryCount
      ? "no similar bug was found in the comparable resolved history"
      : "no comparable resolved-bug history yet";
  const workloadText = workloadRatio < 0.4
    ? "current workload is light"
    : workloadRatio < 0.8
      ? "current workload is moderate"
      : "current workload is high";

  return {
    developer: { id: String(developer._id || developer.id), name: developer.name },
    score,
    category,
    factors: {
      skillMatch,
      historySimilarity: history,
      categoryExperience: experience,
      workloadRatio,
      workloadFit
    },
    weights,
    reason: `${skillText}; ${historyText}; ${experienceText}; ${workloadText}.`
  };
}

export function rankRecommendations(recommendations, limit = 3) {
  return [...recommendations]
    .sort((left, right) => right.score - left.score ||
      left.developer.name.toLowerCase().localeCompare(right.developer.name.toLowerCase()) ||
      left.developer.id.localeCompare(right.developer.id))
    .slice(0, limit);
}

export async function getDeveloperRecommendations(bug) {
  const weights = getRecommendationWeights();
  const project = await Project.findById(bug.projectId).lean();
  if (!project) throw { status: 404, code: "NOT_FOUND", message: "Project not found" };
  const team = await Team.findById(project.teamId).lean();
  if (!team) throw { status: 404, code: "NOT_FOUND", message: "Project team not found" };
  const developers = await User.find({
    _id: { $in: team.memberIds },
    role: "Developer",
    isActive: true,
    availability: true
  }).select("name skills capacity").lean();
  if (!developers.length) return { category: bug.category || bug.ai?.category || null, weights, recommendations: [] };

  const developerIds = developers.map((developer) => developer._id);
  const relatedBugs = await Bug.find({
    projectId: project._id,
    assigneeId: { $in: developerIds },
    status: { $in: [...RESOLVED_STATUSES, ...OPEN_STATUSES] },
    _id: { $ne: bug._id }
  }).select("assigneeId status priority category").lean();
  const historyBugs = relatedBugs.filter((item) => RESOLVED_STATUSES.includes(item.status));
  const historyBugIds = historyBugs.map((item) => item._id);
  const queryFeature = await BugFeature.findOne({ bugId: bug.id, projectId: project._id })
    .select("embedding embeddingModel")
    .lean();
  const features = historyBugIds.length
    ? await BugFeature.find({ bugId: { $in: [bug._id, ...historyBugIds] }, projectId: project._id })
      .select("bugId embedding embeddingModel")
      .lean()
    : queryFeature ? [queryFeature] : [];
  const featureByBugId = new Map(features.map((feature) => [String(feature.bugId), feature]));
  const category = bug.category || bug.ai?.category || null;

  const recommendations = developers.map((developer) => {
    const assignedBugs = relatedBugs.filter((item) => String(item.assigneeId) === String(developer._id));
    const resolved = assignedBugs.filter((item) => RESOLVED_STATUSES.includes(item.status));
    const active = assignedBugs.filter((item) => OPEN_STATUSES.includes(item.status));
    const categoryResolvedCount = category
      ? resolved.filter((item) => item.category === category).length
      : 0;
    const historyFeatures = resolved
      .map((item) => featureByBugId.get(String(item._id)))
      .filter(Boolean);
    const comparableHistoryCount = queryFeature?.embeddingModel
      ? historyFeatures.filter((feature) => feature.embeddingModel === queryFeature.embeddingModel).length
      : 0;
    const workloadPoints = active.reduce(
      (total, item) => total + (PRIORITY_POINTS[item.priority] || PRIORITY_POINTS.P2),
      0
    );
    return scoreDeveloper({
      developer,
      category,
      historySimilarity: meanTopHistorySimilarity(queryFeature, historyFeatures),
      comparableHistoryCount,
      resolvedCategoryCount: categoryResolvedCount,
      workloadPoints,
      weights
    });
  });

  return {
    category,
    weights,
    recommendations: rankRecommendations(recommendations).map((item) => ({
      ...item,
      score: Number(item.score.toFixed(4)),
      factors: Object.fromEntries(
        Object.entries(item.factors).map(([name, value]) => [name, Number(value.toFixed(4))])
      )
    }))
  };
}
