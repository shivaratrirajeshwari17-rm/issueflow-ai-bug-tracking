import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { Activity } from "../src/models/Activity.js";
import { Bug } from "../src/models/Bug.js";
import { BugFeature } from "../src/models/BugFeature.js";
import { Counter } from "../src/models/Counter.js";
import { DuplicateDecision } from "../src/models/DuplicateDecision.js";
import { Project } from "../src/models/Project.js";
import { RefreshToken } from "../src/models/RefreshToken.js";
import { Team } from "../src/models/Team.js";
import { User } from "../src/models/User.js";
import { login as loginService } from "../src/services/authService.js";
import { extractErrorSignature } from "../src/services/aiService.js";
import { scoreCandidates } from "../src/services/duplicateService.js";

let mongo;
let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
});

beforeEach(async () => {
  await Promise.all([
    Activity.deleteMany({}),
    Bug.deleteMany({}),
    BugFeature.deleteMany({}),
    Counter.deleteMany({}),
    DuplicateDecision.deleteMany({}),
    Project.deleteMany({}),
    RefreshToken.deleteMany({}),
    Team.deleteMany({}),
    User.deleteMany({})
  ]);
});

afterEach(() => vi.unstubAllGlobals());

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

async function setup() {
  const passwordHash = await bcrypt.hash("DuplicatePass123!", 4);
  const [manager, reporter] = await User.create([
    { name: "Duplicate Manager", email: "duplicate.manager@example.test", passwordHash, role: "Manager" },
    { name: "Duplicate Reporter", email: "duplicate.reporter@example.test", passwordHash, role: "Reporter" }
  ]);
  const team = await Team.create({ name: "Duplicate Team", managerId: manager.id, memberIds: [reporter.id] });
  const project = await Project.create({ name: "Duplicate Project", key: "DUP", teamId: team.id });
  const otherProject = await Project.create({ name: "Other Project", key: "OTH", teamId: team.id });
  const managerSession = await loginService({ email: manager.email, password: "DuplicatePass123!" });
  const reporterSession = await loginService({ email: reporter.email, password: "DuplicatePass123!" });
  return { manager, reporter, project, otherProject, managerSession, reporterSession };
}

function auth(session) {
  return `Bearer ${session.accessToken}`;
}

describe("duplicate retrieval", () => {
  it("extracts a normalized exception, message, and top stack frames", () => {
    const signature = extractErrorSignature(
      'TypeError: User "alice" failed with code 404\n    at auth.login (C:\\app\\auth.js:42:8)\n    at server.handle (C:\\app\\server.js:90001:4)'
    );

    expect(signature.exception).toBe("typeerror");
    expect(signature.message).toBe("user <value> failed with code 404");
    expect(signature.frames).toHaveLength(2);
    expect(signature.frames[0]).toContain("auth.login");
    expect(signature.frames[0]).not.toContain(":42");
    expect(signature.frames[1]).not.toContain("90001");
  });

  it("boosts shared exception signatures and returns bounded similarity scores", () => {
    const query = {
      title: "NullPointerException after login",
      description: "The login request fails when submitting a valid account.",
      errorMessage: "",
      errorSignature: { exception: "java.lang.nullpointerexception", message: "user <n> missing", frames: ["at auth.login"] }
    };
    const rows = scoreCandidates(query, [
      {
        id: "same-signature",
        title: "Authentication crashes",
        description: "Login fails while submitting an account.",
        errorSignature: { exception: "java.lang.nullpointerexception", message: "user <n> missing", frames: ["at auth.login"] }
      },
      {
        id: "same-words",
        title: "NullPointerException after login",
        description: "The login request fails when submitting a valid account.",
        errorSignature: {}
      }
    ], new Map([["same-signature", 1]]));

    expect(rows[0].bug.id).toBe("same-signature");
    expect(rows[0].scores.signatureBonus).toBe(0.1);
    expect(rows.every((row) => row.score >= 0 && row.score <= 1)).toBe(true);
    expect(rows.every((row) => ["likely_duplicate", "related"].includes(row.band))).toBe(true);
  });

  it("uses lexical similarity when a semantic vector is unavailable", () => {
    const rows = scoreCandidates(
      { title: "Repeated cache crash", description: "Cache crashes when saving changes." },
      [{ id: "lexical-only", title: "Repeated cache crash", description: "Cache crashes when saving changes." }]
    );

    expect(rows[0].scores.semantic).toBe(0);
    expect(rows[0].score).toBe(rows[0].scores.lexical);
  });

  it("returns candidates only from the same project and does not mix semantic model versions", async () => {
    const setupData = await setup();
    const source = await Bug.create({
      key: "DUP-1",
      projectId: setupData.project.id,
      title: "Login fails with session error",
      description: "The sign-in operation fails after the session is refreshed.",
      reporterId: setupData.reporter.id
    });
    const candidate = await Bug.create({
      key: "DUP-2",
      projectId: setupData.project.id,
      title: "Session error during login",
      description: "Signing in fails after refreshing the session.",
      reporterId: setupData.reporter.id
    });
    const otherProjectBug = await Bug.create({
      key: "OTH-1",
      projectId: setupData.otherProject.id,
      title: "Session error during login",
      description: "Signing in fails after refreshing the session.",
      reporterId: setupData.reporter.id
    });
    await BugFeature.create([
      { bugId: source.id, projectId: setupData.project.id, embedding: [1, ...Array(383).fill(0)], embeddingModel: "model-v1", contentHash: "source" },
      { bugId: candidate.id, projectId: setupData.project.id, embedding: [1, ...Array(383).fill(0)], embeddingModel: "model-v2", contentHash: "candidate" },
      { bugId: otherProjectBug.id, projectId: setupData.otherProject.id, embedding: [1, ...Array(383).fill(0)], embeddingModel: "model-v1", contentHash: "other-project" }
    ]);
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
      const body = JSON.parse(options.body);
      expect(body.embedding_model).toBe("model-v1");
      return {
        ok: true,
        json: async () => ({
          results: body.candidates
            .filter((item) => item.embedding_model === body.embedding_model)
            .map((item) => ({ bug_id: item.bug_id, semantic_similarity: 1 }))
        })
      };
    }));

    const response = await request(app)
      .get(`/api/v1/bugs/${source.id}/similar`)
      .set("Authorization", auth(setupData.managerSession));

    expect(response.status).toBe(200);
    expect(response.body.data.map((item) => item.bug.id)).toContain(candidate.id);
    expect(response.body.data.map((item) => item.bug.id)).not.toContain(source.id);
    expect(response.body.data.map((item) => item.bug.id)).not.toContain(otherProjectBug.id);
  });

  it("supports pre-submission duplicate checks using an AI embedding", async () => {
    const setupData = await setup();
    const candidate = await Bug.create({
      key: "DUP-1",
      projectId: setupData.project.id,
      title: "Session refresh error",
      description: "The login session fails when refreshing a valid token.",
      reporterId: setupData.reporter.id
    });
    await BugFeature.create({
      bugId: candidate.id,
      projectId: setupData.project.id,
      embedding: [1, ...Array(383).fill(0)],
      embeddingModel: "model-v1",
      contentHash: "candidate"
    });
    const requestedPaths = [];
    vi.stubGlobal("fetch", vi.fn(async (url, options) => {
      requestedPaths.push(new URL(url).pathname);
      if (String(url).endsWith("/embed")) {
        return {
          ok: true,
          json: async () => ({
            embedding: [1, ...Array(383).fill(0)],
            embedding_model: "model-v1"
          })
        };
      }
      const body = JSON.parse(options.body);
      return {
        ok: true,
        json: async () => ({
          results: body.candidates.map((item) => ({ bug_id: item.bug_id, semantic_similarity: 1 }))
        })
      };
    }));

    const response = await request(app)
      .post("/api/v1/bugs/check-duplicates")
      .set("Authorization", auth(setupData.reporterSession))
      .send({
        projectId: setupData.project.id,
        title: "Session refresh error",
        description: "The login session fails when refreshing a valid token.",
        errorMessage: ""
      });

    expect(response.status).toBe(200);
    expect(response.body.scoreType).toBe("similarity_not_probability");
    expect(response.body.data[0].bug.id).toBe(candidate.id);
    expect(requestedPaths).toEqual(["/embed", "/similar"]);
  });
});

describe("duplicate review decisions", () => {
  it("records a manager confirmation and links the report to its canonical bug", async () => {
    const setupData = await setup();
    const [source, candidate] = await Bug.create([
      {
        key: "DUP-1",
        projectId: setupData.project.id,
        title: "Login session fails",
        description: "The login session fails when refreshing a valid token.",
        reporterId: setupData.reporter.id
      },
      {
        key: "DUP-2",
        projectId: setupData.project.id,
        title: "Session refresh error",
        description: "Refreshing the login token returns an error.",
        reporterId: setupData.reporter.id
      }
    ]);

    const response = await request(app)
      .post(`/api/v1/bugs/${source.id}/duplicate-decision`)
      .set("Authorization", auth(setupData.managerSession))
      .send({ candidateId: candidate.id, decision: "duplicate" });

    expect(response.status).toBe(200);
    expect(response.body.data.bug.status).toBe("duplicate");
    expect(response.body.data.bug.duplicateOfId).toBe(candidate.id);
    expect(await DuplicateDecision.countDocuments({ sourceBugId: source.id, candidateBugId: candidate.id, decision: "duplicate" })).toBe(1);
    expect(await Activity.countDocuments({ bugId: source.id, action: "duplicate_confirmed" })).toBe(1);
  });

  it("persists a rejection without changing the report and rejects non-manager decisions", async () => {
    const setupData = await setup();
    const [source, candidate] = await Bug.create([
      {
        key: "DUP-1",
        projectId: setupData.project.id,
        title: "Login route fails",
        description: "The login route fails after a valid session is created.",
        reporterId: setupData.reporter.id
      },
      {
        key: "DUP-2",
        projectId: setupData.project.id,
        title: "Different session issue",
        description: "The session refresh takes a long time in the background.",
        reporterId: setupData.reporter.id
      }
    ]);
    const denied = await request(app)
      .post(`/api/v1/bugs/${source.id}/duplicate-decision`)
      .set("Authorization", auth(setupData.reporterSession))
      .send({ candidateId: candidate.id, decision: "not_duplicate" });
    expect(denied.status).toBe(403);

    const response = await request(app)
      .post(`/api/v1/bugs/${source.id}/duplicate-decision`)
      .set("Authorization", auth(setupData.managerSession))
      .send({ candidateId: candidate.id, decision: "not_duplicate" });

    expect(response.status).toBe(200);
    expect(response.body.data.bug.status).toBe("open");
    expect(response.body.data.bug.duplicateOfId).toBeNull();
    expect(await DuplicateDecision.countDocuments({ sourceBugId: source.id, candidateBugId: candidate.id, decision: "not_duplicate" })).toBe(1);
  });

  it("rejects a candidate from another project", async () => {
    const setupData = await setup();
    const source = await Bug.create({
      key: "DUP-1",
      projectId: setupData.project.id,
      title: "Session refresh error",
      description: "The login session fails when refreshing a valid token.",
      reporterId: setupData.reporter.id
    });
    const candidate = await Bug.create({
      key: "OTH-1",
      projectId: setupData.otherProject.id,
      title: "Session refresh error",
      description: "The login session fails when refreshing a valid token.",
      reporterId: setupData.reporter.id
    });

    const response = await request(app)
      .post(`/api/v1/bugs/${source.id}/duplicate-decision`)
      .set("Authorization", auth(setupData.managerSession))
      .send({ candidateId: candidate.id, decision: "duplicate" });

    expect(response.status).toBe(400);
    expect(await DuplicateDecision.countDocuments({})).toBe(0);
    expect((await Bug.findById(source.id)).status).toBe("open");
  });
});
