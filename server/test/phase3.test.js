import mongoose from "mongoose";
import crypto from "crypto";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { User } from "../src/models/User.js";
import { Team } from "../src/models/Team.js";
import { Project } from "../src/models/Project.js";
import { RefreshToken } from "../src/models/RefreshToken.js";
import { login as loginService, logout as logoutService, rotateRefresh } from "../src/services/authService.js";

let mongo;
let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Team.deleteMany({}), Project.deleteMany({}), RefreshToken.deleteMany({})]);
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
