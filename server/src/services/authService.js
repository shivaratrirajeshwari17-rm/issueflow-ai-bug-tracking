import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { RefreshToken } from "../models/RefreshToken.js";

const refreshLifetimeMs = 7 * 24 * 60 * 60 * 1000;
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    skills: user.skills,
    capacity: user.capacity,
    availability: user.availability,
    isActive: user.isActive
  };
}

export async function register(input) {
  const existing = await User.findOne({ email: input.email.toLowerCase() });
  if (existing) throw { status: 409, code: "EMAIL_EXISTS", message: "Email is already registered" };

  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash,
    role: "Reporter"
  });
  return issueSession(user);
}

export async function login(input) {
  const user = await User.findOne({ email: input.email.toLowerCase() }).select("+passwordHash");
  if (!user || !user.isActive || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw { status: 401, code: "INVALID_CREDENTIALS", message: "Email or password is incorrect" };
  }
  return issueSession(user);
}

async function issueSession(user) {
  const accessToken = jwt.sign({ sub: user.id, role: user.role }, env.accessSecret, { expiresIn: "15m" });
  const refreshToken = crypto.randomBytes(48).toString("hex");
  const familyId = crypto.randomUUID();
  await RefreshToken.create({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    familyId,
    expiresAt: new Date(Date.now() + refreshLifetimeMs)
  });
  return { accessToken, refreshToken, user: publicUser(user) };
}

export async function rotateRefresh(rawToken) {
  if (!rawToken) throw { status: 401, code: "UNAUTHENTICATED", message: "Refresh token required" };
  const record = await RefreshToken.findOne({ tokenHash: hashToken(rawToken) });
  if (!record) {
    throw { status: 401, code: "INVALID_REFRESH", message: "Refresh token is invalid" };
  }
  if (record.revokedAt || record.expiresAt <= new Date()) {
    await RefreshToken.updateMany(
      { familyId: record.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw { status: 401, code: "REFRESH_REUSE_DETECTED", message: "Refresh-token reuse detected" };
  }

  const user = await User.findById(record.userId);
  if (!user || !user.isActive) throw { status: 401, code: "UNAUTHENTICATED", message: "User is inactive" };

  const accessToken = jwt.sign({ sub: user.id, role: user.role }, env.accessSecret, { expiresIn: "15m" });
  const refreshToken = crypto.randomBytes(48).toString("hex");
  record.revokedAt = new Date();
  record.replacedByTokenHash = hashToken(refreshToken);
  await record.save();
  await RefreshToken.create({
    userId: user.id,
    tokenHash: hashToken(refreshToken),
    familyId: record.familyId,
    expiresAt: new Date(Date.now() + refreshLifetimeMs)
  });
  return { accessToken, refreshToken, user: publicUser(user) };
}

export async function logout(rawToken) {
  if (rawToken) {
    const record = await RefreshToken.findOne({ tokenHash: hashToken(rawToken) });
    if (record) {
      await RefreshToken.updateMany(
        { familyId: record.familyId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
  }
}
