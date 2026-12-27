import mongoose from "mongoose";
import crypto from "crypto";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Team } from "../src/models/Team.js";
import { Project } from "../src/models/Project.js";
import { RefreshToken } from "../src/models/RefreshToken.js";
import { login as loginService, logout as logoutService, rotateRefresh } from "../src/services/authService.js";
import bcrypt from "bcryptjs";
import { Bug } from "../src/models/Bug.js";
import { Comment } from "../src/models/Comment.js";
import { Activity } from "../src/models/Activity.js";
import { Counter } from "../src/models/Counter.js";
import { BugFeature } from "../src/models/BugFeature.js";

let mongo;
let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Team.deleteMany({}), Project.deleteMany({}), RefreshToken.deleteMany({}), Bug.deleteMany({}), Comment.deleteMany({}), Activity.deleteMany({}), Counter.deleteMany({}), BugFeature.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

async function login(email, password = "DemoPass123!") {
  const response = await request(app).post("/api/v1/auth/login").send({ email, password });
  return response;
}

async function registerAdminAndLogin() {
  await request(app).post("/api/v1/auth/register").send({ name: "First Reporter", email: "reporter.test", password: "short" });
  await request(app).post("/api/v1/auth/register").send({ name: "Reporter One", email: "reporter@example.test", password: "DemoPass123!" });
  const reporter = await User.findOne({ email: "reporter@example.test" });
  reporter.role = "Admin";
  await reporter.save();
  return login("reporter@example.test");
}

describe("authentication and permissions", () => {
  it("public registration always creates a Reporter", async () => {
    const response = await request(app).post("/api/v1/auth/register").send({
      name: "New Reporter",
      email: "new@example.test",
      password: "DemoPass123!"
    });

    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe("Reporter");
  });

  it("logs in and reads the authenticated profile", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Login User",
      email: "login@example.test",
      password: "DemoPass123!"
    });
    const loginResponse = await login("login@example.test");
    expect(loginResponse.status).toBe(200);

    const me = await request(app)
      .get("/api/v1/auth/me")
      .set("Authorization", `Bearer ${loginResponse.body.data.accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe("login@example.test");
  });

  it("enforces object-level project access", async () => {
    const adminLogin = await registerAdminAndLogin();
    const adminToken = adminLogin.body.data.accessToken;
    const manager = await User.create({
      name: "Manager One",
      email: "manager@example.test",
      passwordHash: "$2b$12$placeholder",
      role: "Manager"
    });
    await request(app).post("/api/v1/auth/register").send({
      name: "Outsider",
      email: "outsider@example.test",
      password: "DemoPass123!"
    });
    const team = await Team.create({ name: "Private Team", managerId: manager.id, memberIds: [manager.id] });

    const projectResponse = await request(app)
      .post("/api/v1/projects")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Private Project", key: "PRI", teamId: team.id, description: "Test project" });
    expect(projectResponse.status).toBe(201);

    const project = await Project.findOne({ key: "PRI" });
    const outsiderLogin = await login("outsider@example.test");
    const blocked = await request(app)
      .get(`/api/v1/projects/${project.id}`)
      .set("Authorization", `Bearer ${outsiderLogin.body.data.accessToken}`);
    expect(blocked.status).toBe(403);
  });

  it("blocks Reporter role from project creation", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Reporter Access",
      email: "access@example.test",
      password: "DemoPass123!"
    });
    const session = await login("access@example.test");
    const response = await request(app)
      .post("/api/v1/projects")
      .set("Authorization", `Bearer ${session.body.data.accessToken}`)
      .send({ name: "Blocked", key: "BLK", teamId: "507f1f77bcf86cd799439011" });

    expect(response.status).toBe(403);
  });

  it("detects refresh reuse and revokes the token family", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Rotation User",
      email: "rotation@example.test",
      password: "DemoPass123!"
    });
    const session = await loginService({ email: "rotation@example.test", password: "DemoPass123!" });
    const rotated = await rotateRefresh(session.refreshToken);

    await expect(rotateRefresh(session.refreshToken)).rejects.toMatchObject({
      code: "REFRESH_REUSE_DETECTED"
    });

    await expect(rotateRefresh(rotated.refreshToken)).rejects.toMatchObject({
      code: "REFRESH_REUSE_DETECTED"
    });
  });

  it("logout revokes every refresh token in the family", async () => {
    await request(app).post("/api/v1/auth/register").send({
      name: "Logout User",
      email: "logout@example.test",
      password: "DemoPass123!"
    });
    const session = await loginService({ email: "logout@example.test", password: "DemoPass123!" });
    const rotated = await rotateRefresh(session.refreshToken);

    await logoutService(rotated.refreshToken);
    const loggedInRecord = await RefreshToken.findOne({ tokenHash: crypto.createHash("sha256").update(rotated.refreshToken).digest("hex") });
    const activeFamilyTokens = await RefreshToken.countDocuments({ familyId: loggedInRecord.familyId, revokedAt: null });
    expect(activeFamilyTokens).toBe(0);
  });
});

describe("bug lifecycle", () => {
  async function setupProjectUsers() {
    const passwordHash = await bcrypt.hash("DemoPass123!", 12);
    const [manager, developer, reporter] = await User.create([
      { name: "Lifecycle Manager", email: "lifecycle.manager@example.test", passwordHash, role: "Manager" },
      { name: "Lifecycle Developer", email: "lifecycle.developer@example.test", passwordHash, role: "Developer", availability: true, isActive: true },
      { name: "Lifecycle Reporter", email: "lifecycle.reporter@example.test", passwordHash, role: "Reporter" }
    ]);
    const team = await Team.create({ name: "Lifecycle Team", managerId: manager.id, memberIds: [developer.id, reporter.id] });
    const project = await Project.create({ name: "Lifecycle Project", key: "LIF", teamId: team.id });
    const sessions = {
      manager: await loginService({ email: manager.email, password: "DemoPass123!" }),
      developer: await loginService({ email: developer.email, password: "DemoPass123!" }),
      reporter: await loginService({ email: reporter.email, password: "DemoPass123!" })
    };
    return { manager, developer, reporter, team, project, sessions };
  }

  function auth(session) {
    return `Bearer ${session.accessToken}`;
  }

  it("limits Developer updates to labels on bugs assigned to them", async () => {
    const setup = await setupProjectUsers();
    const assignedBug = await Bug.create({
      key: "LIF-1",
      projectId: setup.project.id,
      title: "Assigned label-correction bug",
      description: "A bug used to test assigned Developer label permissions.",
      reporterId: setup.reporter.id,
      assigneeId: setup.developer.id,
      status: "assigned",
      category: "UI",
      severity: "moderate",
      ai: { status: "succeeded", category: "UI" }
    });
    const unassignedBug = await Bug.create({
      key: "LIF-2",
      projectId: setup.project.id,
      title: "Unassigned label-correction bug",
      description: "A bug used to test label permissions before assignment.",
      reporterId: setup.reporter.id,
      status: "triaged",
      category: "UI",
      severity: "moderate"
    });

    const broadUpdate = await request(app)
      .patch(`/api/v1/bugs/${assignedBug.id}`)
      .set("Authorization", auth(setup.sessions.developer))
      .send({ title: "Unauthorized title update", category: "Backend", version: assignedBug.__v });
    expect(broadUpdate.status).toBe(403);

    const unassignedUpdate = await request(app)
      .patch(`/api/v1/bugs/${unassignedBug.id}`)
      .set("Authorization", auth(setup.sessions.developer))
      .send({ category: "Backend", version: unassignedBug.__v });
    expect(unassignedUpdate.status).toBe(403);

    const labelCorrection = await request(app)
      .patch(`/api/v1/bugs/${assignedBug.id}`)
      .set("Authorization", auth(setup.sessions.developer))
      .send({ category: "Backend", severity: "major", version: assignedBug.__v });
    expect(labelCorrection.status).toBe(200);
    expect(labelCorrection.body.data.title).toBe("Assigned label-correction bug");
    expect(labelCorrection.body.data.category).toBe("Backend");
    expect(labelCorrection.body.data.severity).toBe("major");
    expect(labelCorrection.body.data.ai.status).toBe("succeeded");

    const persisted = await Bug.findById(assignedBug.id);
    expect(persisted.title).toBe("Assigned label-correction bug");
    expect(persisted.ai.status).toBe("succeeded");
  });

  it("creates atomic keys and completes open-to-close lifecycle", async () => {
    const setup = await setupProjectUsers();
    const created = await request(app)
      .post("/api/v1/bugs")
      .set("Authorization", auth(setup.sessions.reporter))
      .send({
        projectId: setup.project.id,
        title: "Login page crashes",
        description: "The login page crashes after entering an invalid password.",
        environment: { os: "Windows", browser: "Chrome", appVersion: "1.0" }
      });
    expect(created.status).toBe(201);
    expect(created.body.data.key).toBe("LIF-1");

    const bugId = created.body.data.id || created.body.data._id;
    const triaged = await request(app)
      .post(`/api/v1/bugs/${bugId}/transition`)
      .set("Authorization", auth(setup.sessions.manager))
      .send({ status: "triaged" });
    expect(triaged.status).toBe(200);

    const assigned = await request(app)
      .post(`/api/v1/bugs/${bugId}/assign`)
      .set("Authorization", auth(setup.sessions.manager))
      .send({ assigneeId: setup.developer.id, version: triaged.body.data.__v });
    expect(assigned.status).toBe(200);
    expect(assigned.body.data.status).toBe("assigned");

    for (const status of ["in_progress", "in_review", "resolved"]) {
      const response = await request(app)
        .post(`/api/v1/bugs/${bugId}/transition`)
        .set("Authorization", auth(setup.sessions.developer))
        .send({ status });
      expect(response.status).toBe(200);
    }

    const closed = await request(app)
      .post(`/api/v1/bugs/${bugId}/transition`)
      .set("Authorization", auth(setup.sessions.reporter))
      .send({ status: "closed" });
    expect(closed.status).toBe(200);
    expect(closed.body.data.status).toBe("closed");

    const activities = await request(app)
      .get(`/api/v1/bugs/${bugId}/activity`)
      .set("Authorization", auth(setup.sessions.reporter));
    expect(activities.status).toBe(200);
    expect(activities.body.data.length).toBeGreaterThanOrEqual(5);
  });

  it("rejects invalid transitions and non-assignee developer transitions", async () => {
    const setup = await setupProjectUsers();
    const bug = await Bug.create({
      key: "LIF-1",
      projectId: setup.project.id,
      title: "Invalid transition bug",
      description: "A bug used to test server transition authorization.",
      reporterId: setup.reporter.id,
      status: "open",
      assigneeId: setup.developer.id
    });

    const invalid = await request(app)
      .post(`/api/v1/bugs/${bug.id}/transition`)
      .set("Authorization", auth(setup.sessions.reporter))
      .send({ status: "in_progress" });
    expect(invalid.status).toBe(409);

    const closed = await Bug.findById(bug.id);
    closed.status = "closed";
    await closed.save();
    const reopenWithoutReason = await request(app)
      .post(`/api/v1/bugs/${closed.id}/transition`)
      .set("Authorization", auth(setup.sessions.reporter))
      .send({ status: "reopened" });
    expect(reopenWithoutReason.status).toBe(400);
  });

  it("supports comments and cross-team access denial", async () => {
    const setup = await setupProjectUsers();
    const bug = await Bug.create({
      key: "LIF-1",
      projectId: setup.project.id,
      title: "Commented bug",
      description: "A bug used to test comments and access.",
      reporterId: setup.reporter.id
    });

    const comment = await request(app)
      .post(`/api/v1/bugs/${bug.id}/comments`)
      .set("Authorization", auth(setup.sessions.reporter))
      .send({ body: "I reproduced this on Chrome." });
    expect(comment.status).toBe(201);

    const passwordHash = await bcrypt.hash("DemoPass123!", 12);
    const outsider = await User.create({ name: "Outsider", email: "phase4.outsider@example.test", passwordHash, role: "Developer" });
    const outsiderSession = await loginService({ email: outsider.email, password: "DemoPass123!" });
    const denied = await request(app)
      .get(`/api/v1/bugs/${bug.id}`)
      .set("Authorization", auth(outsiderSession));
    expect(denied.status).toBe(403);
  });

  it("lists bugs with server pagination and search filters", async () => {
    const setup = await setupProjectUsers();
    await Bug.create({
      key: "LIF-1",
      projectId: setup.project.id,
      title: "Searchable crash",
      description: "A crash with a searchable database error.",
      reporterId: setup.reporter.id,
      status: "open"
    });
    const list = await request(app)
      .get("/api/v1/bugs?page=1&limit=10&status=open&search=crash")
      .set("Authorization", auth(setup.sessions.reporter));
    expect(list.status).toBe(200);
    expect(list.body.page).toBe(1);
    expect(list.body.limit).toBe(10);
    expect(list.body.total).toBeGreaterThanOrEqual(1);
  });

  it("stores real prediction and embedding responses", async () => {
    const setup = await setupProjectUsers();
    vi.stubGlobal("fetch", vi.fn(async (_url, options) => {
      const body = JSON.parse(options.body);
      if (String(_url).endsWith("/predict")) {
        return {
          ok: true,
          json: async () => ({
            bug_id: body.bug_id,
            content_hash: body.content_hash,
            category: { label: "Authentication", confidence: 0.82 },
            severity: { label: "major", confidence: 0.74 },
            priority: { label: "P1", confidence: 1 },
            model_versions: { category: "phase5-v1", severity: "phase5-v1", priority: "rule-v1" }
          })
        };
      }
      return {
        ok: true,
        json: async () => ({
          bug_id: body.bug_id,
          content_hash: body.content_hash,
          embedding: [0.1, 0.2, 0.3],
          embedding_model: "sentence-transformers/all-MiniLM-L6-v2"
        })
      };
    }));
    const created = await request(app)
      .post("/api/v1/bugs")
      .set("Authorization", auth(setup.sessions.reporter))
      .send({
        projectId: setup.project.id,
        title: "Authentication crash",
        description: "Invalid authentication causes the application to crash.",
        environment: { os: "Windows" }
      });
    expect(created.status).toBe(201);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const bugId = created.body.data.id || created.body.data._id;
    const persisted = await Bug.findById(bugId);
    expect(persisted.ai.status).toBe("succeeded");
    expect(persisted.category).toBe("Authentication");
    expect(persisted.severity).toBe("major");
    const feature = await BugFeature.findOne({ bugId });
    expect(feature.embedding).toEqual([0.1, 0.2, 0.3]);
    vi.unstubAllGlobals();
  });

  it("keeps bug creation successful and records failed AI analysis when FastAPI is unavailable", async () => {
    const setup = await setupProjectUsers();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("FastAPI unavailable")));
    const created = await request(app)
      .post("/api/v1/bugs")
      .set("Authorization", auth(setup.sessions.reporter))
      .send({
        projectId: setup.project.id,
        title: "AI outage bug",
        description: "Bug creation must succeed even when analysis is unavailable.",
        environment: { os: "Windows" }
      });
    expect(created.status).toBe(201);
    await new Promise((resolve) => setTimeout(resolve, 100));
    const bugId = created.body.data.id || created.body.data._id;
    const persisted = await Bug.findById(bugId);
    expect(persisted.ai.status).toBe("failed");
    expect(persisted.contentHash).toHaveLength(64);
    vi.unstubAllGlobals();
  });
});
