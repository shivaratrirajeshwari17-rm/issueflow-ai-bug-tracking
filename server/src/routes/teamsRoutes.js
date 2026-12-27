import { Router } from "express";
import { z } from "zod";
import { Team } from "../models/Team.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth());

async function canManageTeam(request, team) {
  return request.user.role === "Admin" || String(team.managerId) === String(request.user.id);
}

router.get("/", async (request, response, next) => {
  try {
    const filter = request.user.role === "Admin"
      ? {}
      : request.user.role === "Manager"
        ? { managerId: request.user.id }
        : { memberIds: request.user.id };
    const teams = await Team.find(filter).sort({ name: 1 });
    response.json({ data: teams, page: 1, limit: teams.length, total: teams.length });
  } catch (error) { next(error); }
});

router.post("/", requireRole("Admin", "Manager"), async (request, response, next) => {
  try {
    const parsed = z.object({ name: z.string().trim().min(2).max(100), managerId: z.string().optional(), memberIds: z.array(z.string()).optional() }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid request", details: parsed.error.issues };
    const managerId = request.user.role === "Admin" ? (parsed.data.managerId || request.user.id) : request.user.id;
    const team = await Team.create({ name: parsed.data.name, managerId, memberIds: parsed.data.memberIds || [] });
    response.status(201).json({ data: team });
  } catch (error) { next(error); }
});

router.get("/:id", async (request, response, next) => {
  try {
    const team = await Team.findById(request.params.id);
    if (!team) throw { status: 404, code: "NOT_FOUND", message: "Team not found" };
    if (!(await canManageTeam(request, team)) && !team.memberIds.map(String).includes(String(request.user.id))) {
      throw { status: 403, code: "FORBIDDEN", message: "Team access denied" };
    }
    response.json({ data: team });
  } catch (error) { next(error); }
});

router.patch("/:id", async (request, response, next) => {
  try {
    const team = await Team.findById(request.params.id);
    if (!team) throw { status: 404, code: "NOT_FOUND", message: "Team not found" };
    if (!(await canManageTeam(request, team))) throw { status: 403, code: "FORBIDDEN", message: "Team access denied" };
    const parsed = z.object({ name: z.string().trim().min(2).max(100).optional(), managerId: z.string().optional() }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid request", details: parsed.error.issues };
    if (request.user.role !== "Admin") delete parsed.data.managerId;
    Object.assign(team, parsed.data);
    await team.save();
    response.json({ data: team });
  } catch (error) { next(error); }
});

router.post("/:id/members", async (request, response, next) => {
  try {
    const team = await Team.findById(request.params.id);
    if (!team) throw { status: 404, code: "NOT_FOUND", message: "Team not found" };
    if (!(await canManageTeam(request, team))) throw { status: 403, code: "FORBIDDEN", message: "Team access denied" };
    const parsed = z.object({ userId: z.string() }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid request", details: parsed.error.issues };
    if (!team.memberIds.map(String).includes(parsed.data.userId)) team.memberIds.push(parsed.data.userId);
    await team.save();
    response.json({ data: team });
  } catch (error) { next(error); }
});

router.delete("/:id/members", async (request, response, next) => {
  try {
    const team = await Team.findById(request.params.id);
    if (!team) throw { status: 404, code: "NOT_FOUND", message: "Team not found" };
    if (!(await canManageTeam(request, team))) throw { status: 403, code: "FORBIDDEN", message: "Team access denied" };
    const parsed = z.object({ userId: z.string() }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid request", details: parsed.error.issues };
    team.memberIds = team.memberIds.filter((id) => String(id) !== parsed.data.userId);
    await team.save();
    response.json({ data: team });
  } catch (error) { next(error); }
});

export default router;
