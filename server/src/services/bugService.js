import { Bug } from "../models/Bug.js";
import { Counter } from "../models/Counter.js";
import { Project } from "../models/Project.js";
import { Team } from "../models/Team.js";
import { Activity } from "../models/Activity.js";

export const transitionTable = {
  open: { triaged: ["Admin", "Manager"], rejected: ["Admin", "Manager"], duplicate: ["Admin", "Manager"] },
  triaged: { assigned: ["Admin", "Manager"], rejected: ["Admin", "Manager"], duplicate: ["Admin", "Manager"] },
  assigned: { in_progress: ["Developer"], rejected: ["Admin", "Manager"], reopened: ["Reporter", "Manager", "Admin"] },
  in_progress: { in_review: ["Developer"], reopened: ["Reporter", "Manager", "Admin"] },
  in_review: { resolved: ["Developer"], reopened: ["Reporter", "Manager", "Admin"] },
  resolved: { closed: ["Reporter", "Manager", "Admin"], reopened: ["Reporter", "Manager", "Admin"] },
  closed: { reopened: ["Reporter", "Manager", "Admin"] },
  reopened: { assigned: ["Admin", "Manager"], triaged: ["Admin", "Manager"] },
  duplicate: {},
  rejected: {}
};

export async function getProjectAndTeam(projectId) {
  const project = await Project.findById(projectId);
  if (!project) return null;
  const team = await Team.findById(project.teamId);
  return { project, team };
}

export async function nextBugKey(projectId) {
  const project = await Project.findById(projectId);
  if (!project) throw { status: 404, code: "NOT_FOUND", message: "Project not found" };
  const counter = await Counter.findOneAndUpdate(
    { projectId },
    { $inc: { sequence: 1 } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
  );
  return `${project.key}-${counter.sequence}`;
}

export async function createBug(input, reporter) {
  const key = await nextBugKey(input.projectId);
  return Bug.create({
    ...input,
    key,
    reporterId: reporter.id,
    status: "open",
    ai: { status: "pending" }
  });
}

export async function transitionBug(bug, toStatus, user, meta = {}) {
  const allowedRoles = transitionTable[bug.status]?.[toStatus];
  if (!allowedRoles) throw { status: 409, code: "INVALID_TRANSITION", message: `Cannot transition ${bug.status} to ${toStatus}` };
  if (!allowedRoles.includes(user.role) && !(bug.assigneeId && String(bug.assigneeId) === String(user.id) && user.role === "Developer")) {
    throw { status: 403, code: "FORBIDDEN", message: "You cannot perform this transition" };
  }
  if (bug.status === "assigned" && toStatus === "in_progress" && String(bug.assigneeId) !== String(user.id)) {
    throw { status: 403, code: "FORBIDDEN", message: "Only the assigned developer can start this bug" };
  }
  if (bug.status === "in_progress" && toStatus === "in_review" && String(bug.assigneeId) !== String(user.id)) {
    throw { status: 403, code: "FORBIDDEN", message: "Only the assigned developer can submit this bug for review" };
  }
  if (bug.status === "in_review" && toStatus === "resolved" && String(bug.assigneeId) !== String(user.id)) {
    throw { status: 403, code: "FORBIDDEN", message: "Only the assigned developer can resolve this bug" };
  }
  if (bug.status === "closed" && toStatus === "reopened" && !meta.reason) {
    throw { status: 400, code: "VALIDATION_ERROR", message: "A reason is required to reopen a closed bug" };
  }
  if (toStatus === "resolved") bug.resolvedAt = new Date();
  if (toStatus === "closed") bug.closedAt = new Date();
  if (toStatus === "reopened") bug.assigneeId = meta.reopenAssigneeId || null;
  const fromStatus = bug.status;
  bug.status = toStatus;
  await bug.save();
  await Activity.create({ bugId: bug.id, actorId: user.id, action: "status_changed", from: fromStatus, to: toStatus, meta });
  return bug;
}
