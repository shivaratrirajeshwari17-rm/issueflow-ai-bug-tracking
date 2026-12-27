import { Router } from "express";
import { z } from "zod";
import { Bug } from "../models/Bug.js";
import mongoose from "mongoose";
import { Comment } from "../models/Comment.js";
import { Activity } from "../models/Activity.js";
import { User } from "../models/User.js";
import { DuplicateDecision } from "../models/DuplicateDecision.js";
import { requireAuth } from "../middleware/auth.js";
import { canAccessProject } from "../services/bugAccess.js";
import { createBug, getProjectAndTeam, transitionBug } from "../services/bugService.js";
import { analyzeBug, bugContentHash } from "../services/aiService.js";
import { similarBugsForDraft, similarBugsForStoredBug } from "../services/duplicateService.js";
import { getDeveloperRecommendations } from "../services/recommendationService.js";

const router = Router();
router.use(requireAuth());

const BUG_CONTENT_FIELDS = ["title", "description", "errorMessage", "stepsToReproduce", "expected", "actual", "environment"];
const BUG_UPDATE_FIELDS_BY_ROLE = {
  Admin: new Set([...BUG_CONTENT_FIELDS, "category", "severity", "priority", "duplicateOfId"]),
  Manager: new Set([...BUG_CONTENT_FIELDS, "category", "severity", "priority", "duplicateOfId"]),
  Reporter: new Set(BUG_CONTENT_FIELDS),
  Developer: new Set(["category", "severity"])
};

const bugInputSchema = z.object({
  projectId: z.string(),
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(10000),
  errorMessage: z.string().max(5000).optional(),
  stepsToReproduce: z.array(z.string().max(2000)).max(30).optional(),
  expected: z.string().max(5000).optional(),
  actual: z.string().max(5000).optional(),
  environment: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
  category: z.enum(["UI", "Backend", "Database", "Authentication", "Performance", "Other"]).optional(),
  severity: z.enum(["critical", "major", "moderate", "minor"]).optional(),
  priority: z.enum(["P0", "P1", "P2", "P3"]).optional()
});

async function ensureBugAccess(request, bug) {
  if (!(await canAccessProject(request.user, bug.projectId))) {
    throw { status: 403, code: "FORBIDDEN", message: "Bug access denied" };
  }
}

router.post("/check-duplicates", async (request, response, next) => {
  try {
    const parsed = bugInputSchema.safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid bug", details: parsed.error.issues };
    if (!(await canAccessProject(request.user, parsed.data.projectId))) throw { status: 403, code: "FORBIDDEN", message: "Project access denied" };
    const data = await similarBugsForDraft(parsed.data, request.requestId);
    response.json({ data, scoreType: "similarity_not_probability" });
  } catch (error) { next(error); }
});

router.get("/", async (request, response, next) => {
  try {
    const page = Math.max(1, Number(request.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(request.query.limit || 20)));
    const filter = {};
    for (const [field, query] of [["projectId", "project"], ["status", "status"], ["category", "category"], ["severity", "severity"], ["priority", "priority"], ["assigneeId", "assignee"], ["reporterId", "reporter"]]) {
      if (request.query[query]) filter[field] = request.query[query];
    }
    if (request.query.search) filter.$text = { $search: String(request.query.search) };
    if (request.query.from || request.query.to) {
      filter.createdAt = {};
      if (request.query.from) filter.createdAt.$gte = new Date(String(request.query.from));
      if (request.query.to) filter.createdAt.$lte = new Date(String(request.query.to));
    }
    if (request.user.role !== "Admin") {
      const projectFilter = [];
      const allBugs = await Bug.find(filter).select("projectId").lean();
      for (const candidate of allBugs) {
        if (await canAccessProject(request.user, candidate.projectId)) projectFilter.push(candidate.projectId);
      }
      filter.projectId = { $in: [...new Set(projectFilter.map(String))] };
    }
    const [bugs, total] = await Promise.all([
      Bug.find(filter).populate("reporterId", "name email").populate("assigneeId", "name email").skip((page - 1) * limit).limit(limit).sort({ createdAt: -1 }),
      Bug.countDocuments(filter)
    ]);
    response.json({ data: bugs, page, limit, total });
  } catch (error) { next(error); }
});

router.post("/", async (request, response, next) => {
  try {
    const parsed = bugInputSchema.safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid bug", details: parsed.error.issues };
    if (!(await canAccessProject(request.user, parsed.data.projectId))) throw { status: 403, code: "FORBIDDEN", message: "Project access denied" };
    const bug = await createBug(parsed.data, request.user);
    bug.contentHash = bugContentHash(bug);
    bug.ai = { status: "pending" };
    await bug.save();
    await Activity.create({ bugId: bug.id, actorId: request.user.id, action: "created", to: "open", meta: { key: bug.key } });
    void analyzeBug(bug, request.requestId).catch(() => undefined);
    response.status(201).json({ data: bug });
  } catch (error) { next(error); }
});

router.get("/:id", async (request, response, next) => {
  try {
    const bug = await Bug.findById(request.params.id).populate("reporterId", "name email").populate("assigneeId", "name email");
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    response.json({ data: bug });
  } catch (error) { next(error); }
});

router.get("/:id/similar", async (request, response, next) => {
  try {
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    const data = await similarBugsForStoredBug(bug, request.requestId);
    response.json({ data, scoreType: "similarity_not_probability" });
  } catch (error) { next(error); }
});

router.get("/:id/recommendations", async (request, response, next) => {
  try {
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    const data = await getDeveloperRecommendations(bug);
    response.json({ data });
  } catch (error) { next(error); }
});

router.post("/:id/duplicate-decision", async (request, response, next) => {
  try {
    if (!["Admin", "Manager"].includes(request.user.role)) throw { status: 403, code: "FORBIDDEN", message: "Only managers and admins can review duplicates" };
    const parsed = z.object({
      candidateId: z.string().refine(mongoose.isValidObjectId, "Invalid candidate ID"),
      decision: z.enum(["duplicate", "not_duplicate"])
    }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid duplicate decision", details: parsed.error.issues };
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    const candidate = await Bug.findById(parsed.data.candidateId);
    if (!candidate) throw { status: 404, code: "NOT_FOUND", message: "Candidate bug not found" };
    await ensureBugAccess(request, candidate);
    if (bug.id === candidate.id || String(bug.projectId) !== String(candidate.projectId) ||
      candidate.status === "duplicate" || candidate.status === "rejected") {
      throw { status: 400, code: "INVALID_DUPLICATE", message: "Candidate must be a different canonical bug in the same project" };
    }
    if (bug.status === "duplicate" || bug.status === "rejected") {
      throw { status: 409, code: "INVALID_DUPLICATE", message: "This bug cannot receive a duplicate decision" };
    }
    const decision = await DuplicateDecision.findOneAndUpdate(
      { sourceBugId: bug.id, candidateBugId: candidate.id },
      { $set: { decision: parsed.data.decision, reviewerId: request.user.id } },
      { upsert: true, returnDocument: "after", runValidators: true }
    );
    if (parsed.data.decision === "duplicate") {
      bug.duplicateOfId = candidate.id;
      bug.status = "duplicate";
      await bug.save();
    }
    await Activity.create({
      bugId: bug.id,
      actorId: request.user.id,
      action: parsed.data.decision === "duplicate" ? "duplicate_confirmed" : "duplicate_rejected",
      meta: { candidateBugId: candidate.id, candidateKey: candidate.key }
    });
    response.json({ data: { decision, bug } });
  } catch (error) { next(error); }
});

router.patch("/:id", async (request, response, next) => {
  try {
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    const allowedFields = BUG_UPDATE_FIELDS_BY_ROLE[request.user.role];
    if (!allowedFields) throw { status: 403, code: "FORBIDDEN", message: "Bug access denied" };
    if (request.user.role === "Reporter" && (bug.status !== "open" || String(bug.reporterId) !== String(request.user.id))) {
      throw { status: 403, code: "FORBIDDEN", message: "Only the reporter can edit an untriaged bug" };
    }
    if (request.user.role === "Developer" && String(bug.assigneeId) !== String(request.user.id)) {
      throw { status: 403, code: "FORBIDDEN", message: "Only the assigned developer can correct bug labels" };
    }
    const schema = z.object({
      title: z.string().trim().min(3).max(200).optional(),
      description: z.string().trim().min(10).max(10000).optional(),
      errorMessage: z.string().max(5000).optional(),
      stepsToReproduce: z.array(z.string().max(2000)).max(30).optional(),
      expected: z.string().max(5000).optional(),
      actual: z.string().max(5000).optional(),
      environment: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
      category: z.enum(["UI", "Backend", "Database", "Authentication", "Performance", "Other"]).optional(),
      severity: z.enum(["critical", "major", "moderate", "minor"]).optional(),
      priority: z.enum(["P0", "P1", "P2", "P3"]).optional(),
      version: z.number().int().optional(),
      duplicateOfId: z.string().nullable().optional()
    }).strict();
    const parsed = schema.safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid bug update", details: parsed.error.issues };
    const { version, duplicateOfId, ...updates } = parsed.data;
    const forbiddenFields = Object.keys(updates).filter((field) => !allowedFields.has(field));
    if (forbiddenFields.length) {
      throw { status: 403, code: "FORBIDDEN", message: "You cannot update these bug fields" };
    }
    if (typeof version === "number" && version !== bug.__v) throw { status: 409, code: "CONFLICT", message: "Bug was updated by someone else" };
    if (duplicateOfId) {
      const target = await Bug.findById(duplicateOfId);
      if (!target || target.status === "duplicate" || target.status === "rejected") throw { status: 400, code: "INVALID_DUPLICATE", message: "Duplicate target must be canonical" };
      if (String(target.projectId) !== String(bug.projectId)) throw { status: 400, code: "INVALID_DUPLICATE", message: "Duplicate target must be in the same project" };
      if (target.id === bug.id) throw { status: 400, code: "INVALID_DUPLICATE", message: "A bug cannot duplicate itself" };
      let cursor = target;
      const seen = new Set([String(bug.id)]);
      while (cursor.duplicateOfId) {
        if (seen.has(String(cursor.duplicateOfId))) throw { status: 400, code: "INVALID_DUPLICATE", message: "Duplicate cycle detected" };
        seen.add(String(cursor.duplicateOfId));
        cursor = await Bug.findById(cursor.duplicateOfId);
        if (!cursor) break;
      }
      updates.duplicateOfId = duplicateOfId;
      updates.status = "duplicate";
    }
    Object.assign(bug, updates);
    const contentChanged = BUG_CONTENT_FIELDS.some((field) => Object.hasOwn(updates, field));
    if (contentChanged) {
      bug.contentHash = bugContentHash(bug);
      bug.ai = { ...(bug.ai?.toObject?.() || bug.ai || {}), status: "pending" };
    }
    await bug.save();
    await Activity.create({ bugId: bug.id, actorId: request.user.id, action: "updated", meta: updates });
    if (contentChanged) void analyzeBug(bug, request.requestId).catch(() => undefined);
    response.json({ data: bug });
  } catch (error) { next(error); }
});

router.post("/:id/transition", async (request, response, next) => {
  try {
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    const parsed = z.object({ status: z.enum(["triaged", "assigned", "in_progress", "in_review", "resolved", "closed", "reopened", "duplicate", "rejected"]), reason: z.string().max(1000).optional(), reopenAssigneeId: z.string().optional() }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid transition", details: parsed.error.issues };
    const updated = await transitionBug(bug, parsed.data.status, request.user, parsed.data);
    response.json({ data: updated });
  } catch (error) { next(error); }
});

router.post("/:id/assign", async (request, response, next) => {
  try {
    if (!["Admin", "Manager"].includes(request.user.role)) throw { status: 403, code: "FORBIDDEN", message: "Only managers and admins can assign bugs" };
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    const parsed = z.object({ assigneeId: z.string(), version: z.number().int().optional() }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid assignment", details: parsed.error.issues };
    if (typeof parsed.data.version === "number" && parsed.data.version !== bug.__v) throw { status: 409, code: "CONFLICT", message: "Bug was updated by someone else" };
    const developer = await User.findById(parsed.data.assigneeId);
    if (!developer || developer.role !== "Developer" || !developer.isActive) throw { status: 400, code: "INVALID_ASSIGNEE", message: "Assignee must be an active developer" };
    const { team } = await getProjectAndTeam(bug.projectId);
    if (!team.memberIds.map(String).includes(String(developer.id))) throw { status: 400, code: "INVALID_ASSIGNEE", message: "Assignee must belong to the project team" };
    bug.assigneeId = developer.id;
    bug.status = "assigned";
    await bug.save();
    await Activity.create({ bugId: bug.id, actorId: request.user.id, action: "assigned", to: "assigned", meta: { assigneeId: developer.id } });
    response.json({ data: bug });
  } catch (error) { next(error); }
});

router.post("/:id/analyze", async (request, response, next) => {
  try {
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    bug.contentHash = bugContentHash(bug);
    bug.ai = { ...(bug.ai?.toObject?.() || bug.ai || {}), status: "pending" };
    await bug.save();
    const result = await analyzeBug(bug, request.requestId);
    const updated = await Bug.findById(bug.id);
    response.json({ data: { analysis: result, bug: updated } });
  } catch (error) { next(error); }
});

router.get("/:id/comments", async (request, response, next) => {
  try {
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    const comments = await Comment.find({ bugId: bug.id }).populate("authorId", "name email").sort({ createdAt: 1 });
    response.json({ data: comments, page: 1, limit: comments.length, total: comments.length });
  } catch (error) { next(error); }
});

router.post("/:id/comments", async (request, response, next) => {
  try {
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    const parsed = z.object({ body: z.string().trim().min(1).max(5000) }).safeParse(request.body);
    if (!parsed.success) throw { status: 400, code: "VALIDATION_ERROR", message: "Invalid comment", details: parsed.error.issues };
    const comment = await Comment.create({ bugId: bug.id, authorId: request.user.id, body: parsed.data.body });
    await Activity.create({ bugId: bug.id, actorId: request.user.id, action: "commented", meta: { commentId: comment.id } });
    response.status(201).json({ data: comment });
  } catch (error) { next(error); }
});

router.get("/:id/activity", async (request, response, next) => {
  try {
    const bug = await Bug.findById(request.params.id);
    if (!bug) throw { status: 404, code: "NOT_FOUND", message: "Bug not found" };
    await ensureBugAccess(request, bug);
    const activities = await Activity.find({ bugId: bug.id }).populate("actorId", "name email").sort({ createdAt: 1 });
    response.json({ data: activities, page: 1, limit: activities.length, total: activities.length });
  } catch (error) { next(error); }
});

export default router;
