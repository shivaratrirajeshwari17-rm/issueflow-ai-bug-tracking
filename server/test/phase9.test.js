import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Bug } from "../src/models/Bug.js";
import { Project } from "../src/models/Project.js";
import { RefreshToken } from "../src/models/RefreshToken.js";
import { Team } from "../src/models/Team.js";
import { User } from "../src/models/User.js";
import { login as loginService } from "../src/services/authService.js";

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

describe("project-scoped analytics", () => {
  it("returns summary, distribution, trends, and workload figures from visible project bugs", async () => {
    const passwordHash = await bcrypt.hash("AnalyticsPass123!", 4);
    const [manager, reporter, developer, otherManager, outsider] = await User.create([
      { name: "Analytics Manager", email: "analytics.manager@example.test", passwordHash, role: "Manager" },
      { name: "Analytics Reporter", email: "analytics.reporter@example.test", passwordHash, role: "Reporter" },
      { name: "Analytics Developer", email: "analytics.developer@example.test", passwordHash, role: "Developer", capacity: 4 },
      { name: "Other Manager", email: "other.manager.analytics@example.test", passwordHash, role: "Manager" },
      { name: "Analytics Outsider", email: "analytics.outsider@example.test", passwordHash, role: "Reporter" }
    ]);
    const team = await Team.create({ name: "Analytics Team", managerId: manager.id, memberIds: [reporter.id, developer.id] });
    const otherTeam = await Team.create({ name: "Private Analytics Team", managerId: otherManager.id, memberIds: [outsider.id] });
    const [project, secondProject, privateProject] = await Project.create([
      { name: "Visible Project", key: "ANL", teamId: team.id },
      { name: "Second Visible Project", key: "ANL2", teamId: team.id },
      { name: "Private Project", key: "PRV", teamId: otherTeam.id }
    ]);
    const now = new Date();
    const day = 24 * 60 * 60 * 1000;
    await Bug.create([
      {
        key: "ANL-1",
        projectId: project.id,
        title: "Open UI bug",
        description: "An open UI issue used to validate analytics aggregation.",
        reporterId: reporter.id,
        assigneeId: developer.id,
        status: "open",
        category: "UI",
        severity: "major",
        priority: "P0",
        createdAt: now
      },
      {
        key: "ANL-2",
        projectId: project.id,
        title: "Resolved backend bug",
        description: "A resolved backend issue used to validate analytics aggregation.",
        reporterId: reporter.id,
        assigneeId: developer.id,
        status: "resolved",
        category: "Backend",
        severity: "moderate",
        priority: "P1",
        resolvedAt: now,
        createdAt: new Date(now.getTime() - (2 * day))
      },
      {
        key: "ANL-3",
        projectId: project.id,
        title: "Duplicate UI bug",
        description: "A duplicate UI issue used to validate analytics aggregation.",
        reporterId: reporter.id,
        status: "duplicate",
        category: "UI",
        severity: "minor",
        priority: "P2",
        createdAt: new Date(now.getTime() - day)
      },
      {
        key: "ANL-4",
        projectId: project.id,
        title: "Closed UI bug",
        description: "A closed UI issue used to validate analytics aggregation.",
        reporterId: reporter.id,
        assigneeId: developer.id,
        status: "closed",
        category: "UI",
        severity: "critical",
        priority: "P3",
        resolvedAt: new Date(now.getTime() - (2 * day)),
        createdAt: new Date(now.getTime() - (4 * day))
      },
      {
        key: "ANL2-1",
        projectId: secondProject.id,
        title: "Assigned uncategorized bug",
        description: "An assigned issue with no category or priority.",
        reporterId: reporter.id,
        assigneeId: developer.id,
        status: "assigned",
        createdAt: now
      },
      {
        key: "PRV-1",
        projectId: privateProject.id,
        title: "Private bug",
        description: "A bug that must be excluded from this manager's analytics.",
        reporterId: outsider.id,
        status: "open",
        category: "Authentication",
        priority: "P0",
        createdAt: now
      }
    ]);
    const session = await loginService({ email: manager.email, password: "AnalyticsPass123!" });
    const headers = { Authorization: auth(session) };

    const [summary, distribution, trends, workload] = await Promise.all([
      request(app).get("/api/v1/analytics/summary").set(headers),
      request(app).get("/api/v1/analytics/distribution").set(headers),
      request(app).get("/api/v1/analytics/trends?days=7").set(headers),
      request(app).get("/api/v1/analytics/workload").set(headers)
    ]);

    expect(summary.status).toBe(200);
    expect(summary.body.data).toMatchObject({ total: 5, open: 2, resolved: 2, duplicates: 1 });
    expect(summary.body.data.byStatus.reduce((total, item) => total + item.count, 0)).toBe(5);
    expect(distribution.status).toBe(200);
    expect(distribution.body.data.category).toEqual(expect.arrayContaining([
      { label: "UI", count: 3 },
      { label: "Backend", count: 1 },
      { label: "Uncategorized", count: 1 }
    ]));
    expect(trends.status).toBe(200);
    expect(trends.body.data).toHaveLength(7);
    expect(trends.body.data.reduce((total, item) => total + item.created, 0)).toBe(5);
    expect(trends.body.data.reduce((total, item) => total + item.resolved, 0)).toBe(2);
    expect(workload.status).toBe(200);
    expect(workload.body.data.developers).toHaveLength(1);
    expect(workload.body.data.developers[0]).toMatchObject({
      developer: { id: developer.id, name: "Analytics Developer" },
      activeBugs: 2,
      workloadPoints: 6,
      capacity: 4,
      workloadRatio: 1
    });
    expect(workload.body.data.unassignedActiveBugs).toBe(0);
  });

  it("returns empty aggregates outside a user's project scope and validates trend ranges", async () => {
    const passwordHash = await bcrypt.hash("AnalyticsPass123!", 4);
    const outsider = await User.create({
      name: "No Project User",
      email: "no.project.analytics@example.test",
      passwordHash,
      role: "Reporter"
    });
    const session = await loginService({ email: outsider.email, password: "AnalyticsPass123!" });
    const headers = { Authorization: auth(session) };

    const summary = await request(app).get("/api/v1/analytics/summary").set(headers);
    const workload = await request(app).get("/api/v1/analytics/workload").set(headers);
    const invalidTrends = await request(app).get("/api/v1/analytics/trends?days=2").set(headers);

    expect(summary.status).toBe(200);
    expect(summary.body.data.total).toBe(0);
    expect(workload.body.data).toEqual({ developers: [], unassignedActiveBugs: 0 });
    expect(invalidTrends.status).toBe(400);
  });
});
