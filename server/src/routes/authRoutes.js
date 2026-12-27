import { Router } from "express";
import { z } from "zod";
import { login, logout, publicUser, register, rotateRefresh } from "../services/authService.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const credentialsSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(8).max(128)
});
const registerSchema = credentialsSchema.extend({
  name: z.string().trim().min(2).max(100)
});

function validate(schema, body) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid request", details: parsed.error.issues };
  return parsed.data;
}

router.post("/register", async (request, response, next) => {
  try {
    const session = await register(validate(registerSchema, request.body));
    response.cookie("refreshToken", session.refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", maxAge: 7 * 24 * 60 * 60 * 1000 });
    response.status(201).json({ data: { accessToken: session.accessToken, user: session.user } });
  } catch (error) { next(error); }
});

router.post("/login", async (request, response, next) => {
  try {
    const session = await login(validate(credentialsSchema, request.body));
    response.cookie("refreshToken", session.refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", maxAge: 7 * 24 * 60 * 60 * 1000 });
    response.json({ data: { accessToken: session.accessToken, user: session.user } });
  } catch (error) { next(error); }
});

router.post("/refresh", async (request, response, next) => {
  try {
    const session = await rotateRefresh(request.cookies.refreshToken);
    response.cookie("refreshToken", session.refreshToken, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", maxAge: 7 * 24 * 60 * 60 * 1000 });
    response.json({ data: { accessToken: session.accessToken, user: session.user } });
  } catch (error) { next(error); }
});

router.post("/logout", async (request, response, next) => {
  try {
    await logout(request.cookies.refreshToken);
    response.clearCookie("refreshToken");
    response.json({ data: { loggedOut: true } });
  } catch (error) { next(error); }
});

router.get("/me", requireAuth(), (request, response) => response.json({ data: publicUser(request.user) }));

router.patch("/me", requireAuth(), async (request, response, next) => {
  try {
    const schema = z.object({ name: z.string().trim().min(2).max(100).optional(), skills: z.array(z.object({ category: z.enum(["UI", "Backend", "Database", "Authentication", "Performance", "Other"]), level: z.number().int().min(1).max(5) })).optional(), capacity: z.number().int().min(1).optional(), availability: z.boolean().optional() });
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid request", details: parsed.error.issues };
    Object.assign(request.user, parsed.data);
    await request.user.save();
    response.json({ data: publicUser(request.user) });
  } catch (error) { next(error); }
});

export default router;
