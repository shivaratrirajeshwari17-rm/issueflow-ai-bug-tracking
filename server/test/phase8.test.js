import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Bug } from "../src/models/Bug.js";
import { BugFeature } from "../src/models/BugFeature.js";
import { Project } from "../src/models/Project.js";
import { RefreshToken } from "../src/models/RefreshToken.js";
import { Team } from "../src/models/Team.js";
import { User } from "../src/models/User.js";
import { login as loginService } from "../src/services/authService.js";
import {
  categoryExperience,
  getRecommendationWeights,
  meanTopHistorySimilarity,
  rankRecommendations,
  scoreDeveloper
} from "../src/services/recommendationService.js";

let mongo;
let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
});

beforeEach(async () => {
  await Promise.all([
    Bug.deleteMany({}),
    BugFeature.deleteMany({}),
    Project.deleteMany({}),
    RefreshToken.deleteMany({}),
    Team.deleteMany({}),
    User.deleteMany({})
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

function auth(session) {
  return `Bearer ${session.accessToken}`;
}

describe("recommendation scoring", () => {
  it("normalizes configured weights and uses the specified defaults", () => {
    const defaults = getRecommendationWeights({});
    expect(defaults).toEqual({
      skillMatch: 0.35,
      historySimilarity: 0.25,
      categoryExperience: 0.15,
      workloadFit: 0.25
    });

    const configured = getRecommendationWeights({
      RECOMMENDATION_WEIGHT_SKILL_MATCH: "2",
      RECOMMENDATION_WEIGHT_HISTORY_SIMILARITY: "1",
      RECOMMENDATION_WEIGHT_CATEGORY_EXPERIENCE: "0",
      RECOMMENDATION_WEIGHT_WORKLOAD: "1"
    });
    expect(Object.values(configured).reduce((sum, weight) => sum + weight, 0)).toBe(1);
    expect(configured.skillMatch).toBe(0.5);
  });

  it("averages only the top three comparable resolved-history similarities", () => {
    const queryFeature = { embeddingModel: "model-v1", embedding: [1, 0] };
    const similarity = meanTopHistorySimilarity(queryFeature, [
      { embeddingModel: "model-v1", embedding: [1, 0] },
      { embeddingModel: "model-v1", embedding: [0.8, 0.6] },
      { embeddingModel: "model-v1", embedding: [0.6, 0.8] },
      { embeddingModel: "model-v1", embedding: [-1, 0] },
      { embeddingModel: "model-v2", embedding: [1, 0] }
    ]);

    expect(similarity).toBeCloseTo(0.8);
  });

  it("uses explicit cold-start defaults and resolves equal-score ties deterministically", () => {
    const weights = getRecommendationWeights({});
    const coldStart = (id, name) => scoreDeveloper({
      developer: { id, name, skills: [], capacity: 5 },
      category: "Backend",
      historySimilarity: 0,
      resolvedCategoryCount: 0,
      workloadPoints: 0,
      weights
    });
    const recommendations = rankRecommendations([
      coldStart("b-id", "Beta"),
      coldStart("a-id", "Alpha")
    ]);

    expect(recommendations.map((item) => item.developer.name)).toEqual(["Alpha", "Beta"]);
    expect(recommendations[0].score).toBe(0.25);
    expect(recommendations[0].factors).toMatchObject({
      skillMatch: 0,
      historySimilarity: 0,
      categoryExperience: 0,
      workloadRatio: 0,
      workloadFit: 1
    });
    expect(recommendations[0].reason).toContain("no recorded Backend skill rating");
    expect(categoryExperience(10)).toBe(1);
  });

  it("rejects invalid recommendation weights rather than silently defaulting", () => {
    expect(() => getRecommendationWeights({
      RECOMMENDATION_WEIGHT_SKILL_MATCH: "-1"
    })).toThrow();
    expect(() => getRecommendationWeights({
      RECOMMENDATION_WEIGHT_SKILL_MATCH: "0",
      RECOMMENDATION_WEIGHT_HISTORY_SIMILARITY: "0",
      RECOMMENDATION_WEIGHT_CATEGORY_EXPERIENCE: "0",
      RECOMMENDATION_WEIGHT_WORKLOAD: "0"
    })).toThrow();
  });
});

describe("recommendations API", () => {
  it("ranks only active, available project developers using skills, history, experience, and workload", async () => {
    const passwordHash = await bcrypt.hash("RecommendPass123!", 4);
    const [manager, reporter, alpha, beta, inactive, unavailable, outside] = await User.create([
      { name: "Recommend Manager", email: "recommend.manager@example.test", passwordHash, role: "Manager" },
      { name: "Recommend Reporter", email: "recommend.reporter@example.test", passwordHash, role: "Reporter" },
      { name: "Alpha Developer", email: "alpha.dev@example.test", passwordHash, role: "Developer", skills: [{ category: "Backend", level: 5 }], capacity: 5 },
      { name: "Beta Developer", email: "beta.dev@example.test", passwordHash, role: "Developer", skills: [{ category: "Backend", level: 1 }], capacity: 5 },
      { name: "Inactive Developer", email: "inactive.dev@example.test", passwordHash, role: "Developer", isActive: false },
      { name: "Unavailable Developer", email: "unavailable.dev@example.test", passwordHash, role: "Developer", availability: false },
      { name: "Outside Developer", email: "outside.dev@example.test", passwordHash, role: "Developer" }
    ]);
    const team = await Team.create({
      name: "Recommendation Team",
      managerId: manager.id,
      memberIds: [reporter.id, alpha.id, beta.id, inactive.id, unavailable.id]
    });
    const project = await Project.create({ name: "Recommendation Project", key: "REC", teamId: team.id });
    const [bug, resolved] = await Bug.create([
      {
        key: "REC-1",
        projectId: project.id,
        title: "Cache write fails",
        description: "The cache write fails when saving a project update.",
        reporterId: reporter.id,
        category: "Backend"
      },
      {
        key: "REC-2",
        projectId: project.id,
        title: "Cache update fails",
        description: "A resolved cache write failure.",
        reporterId: reporter.id,
        assigneeId: alpha.id,
        category: "Backend",
        status: "resolved"
      },
      {
        key: "REC-3",
        projectId: project.id,
        title: "Critical cache outage",
        description: "The production cache is unavailable.",
        reporterId: reporter.id,
        assigneeId: alpha.id,
        category: "Backend",
        priority: "P0",
        status: "in_progress"
      }
    ]);
    await BugFeature.create([
      { bugId: bug.id, projectId: project.id, embedding: [1, ...Array(383).fill(0)], embeddingModel: "model-v1", contentHash: "bug" },
      { bugId: resolved.id, projectId: project.id, embedding: [1, ...Array(383).fill(0)], embeddingModel: "model-v1", contentHash: "resolved" }
    ]);
    const managerSession = await loginService({ email: manager.email, password: "RecommendPass123!" });
    const outsiderSession = await loginService({ email: outside.email, password: "RecommendPass123!" });

    const response = await request(app)
      .get(`/api/v1/bugs/${bug.id}/recommendations`)
      .set("Authorization", auth(managerSession));
    const recommendations = response.body.data.recommendations;

    expect(response.status).toBe(200);
    expect(recommendations).toHaveLength(2);
    expect(recommendations.map((item) => item.developer.id)).toEqual([alpha.id, beta.id]);
    expect(recommendations[0].factors).toMatchObject({
      skillMatch: 1,
      historySimilarity: 1,
      workloadRatio: 0.8,
      workloadFit: 0.2
    });
    expect(recommendations[0].factors.categoryExperience).toBeCloseTo(Math.log1p(1) / Math.log1p(10));
    expect(recommendations[0].score).toBeGreaterThan(recommendations[1].score);
    expect(recommendations[0].reason).toContain("Backend skill level 5/5");

    const denied = await request(app)
      .get(`/api/v1/bugs/${bug.id}/recommendations`)
      .set("Authorization", auth(outsiderSession));
    expect(denied.status).toBe(403);
  });
});
