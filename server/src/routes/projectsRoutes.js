import { Router } from "express";
import { z } from "zod";
import { Project } from "../models/Project.js";
import { Team } from "../models/Team.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth());

router.get("/", async (request, response, next) => {
  try {
    const page = Math.max(1, Number(request.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(request.query.limit || 20)));
    const teams = await Team.find(
      request.user.role === "Admin"
        ? {}
        : request.user.role === "Manager"
          ? { managerId: request.user.id }
          : { memberIds: request.user.id }
    ).select("_id");
    const filter = { teamId: { $in: teams.map((team) => team.id) } };
    if (request.query.archived === "true") filter.isArchived = true;
    const [projects, total] = await Promise.all([
      Project.find(filter).skip((page - 1) * limit).limit(limit).sort({ name: 1 }),
      Project.countDocuments(filter)
    ]);
    response.json({ data: projects, page, limit, total });
  } catch (error) { next(error); }
});

router.post("/", async (request, response, next) => {
  try {
    if (!["Admin", "Manager"].includes(request.user.role)) throw { status: 403, code: "FORBIDDEN", message: "Project access denied" };
    const parsed = z.object({ name: z.string().trim().min(2).max(100), key: z.string().trim().min(2).max(12).regex(/^[A-Za-z0-9_-]+$/), teamId: z.string(), description: z.string().max(2000).optional() }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid request", details: parsed.error.issues };
    const team = await Team.findById(parsed.data.teamId);
    if (!team) throw { status: 404, code: "NOT_FOUND", message: "Team not found" };
    if (request.user.role !== "Admin" && String(team.managerId) !== String(request.user.id)) throw { status: 403, code: "FORBIDDEN", message: "Project access denied" };
    const project = await Project.create(parsed.data);
    response.status(201).json({ data: project });
  } catch (error) { next(error); }
});

router.get("/:id", async (request, response, next) => {
  try {
    const project = await Project.findById(request.params.id);
    if (!project) throw { status: 404, code: "NOT_FOUND", message: "Project not found" };
    const team = await Team.findById(project.teamId);
    const allowed = request.user.role === "Admin" || String(team.managerId) === String(request.user.id) || team.memberIds.map(String).includes(String(request.user.id));
    if (!allowed) throw { status: 403, code: "FORBIDDEN", message: "Project access denied" };
    response.json({ data: project });
  } catch (error) { next(error); }
});

router.patch("/:id", async (request, response, next) => {
  try {
    if (!["Admin", "Manager"].includes(request.user.role)) throw { status: 403, code: "FORBIDDEN", message: "Project access denied" };
    const project = await Project.findById(request.params.id);
    if (!project) throw { status: 404, code: "NOT_FOUND", message: "Project not found" };
    const team = await Team.findById(project.teamId);
    if (request.user.role !== "Admin" && String(team.managerId) !== String(request.user.id)) throw { status: 403, code: "FORBIDDEN", message: "Project access denied" };
    const parsed = z.object({ name: z.string().trim().min(2).max(100).optional(), description: z.string().max(2000).optional(), isArchived: z.boolean().optional() }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid request", details: parsed.error.issues };
    Object.assign(project, parsed.data);
    await project.save();
    response.json({ data: project });
  } catch (error) { next(error); }
});

export default router;
