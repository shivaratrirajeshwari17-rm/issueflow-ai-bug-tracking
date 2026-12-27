import { Bug } from "../models/Bug.js";
import { Project } from "../models/Project.js";
import { Team } from "../models/Team.js";
import { User } from "../models/User.js";
import { ACTIVE_BUG_STATUSES, workloadPointsForPriority } from "./workload.js";

const RESOLVED_STATUSES = ["resolved", "closed"];

function sumStatuses(rows, statuses) {
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  return statuses.reduce((total, status) => total + (counts.get(status) || 0), 0);
}

export async function accessibleAnalyticsScope(user) {
  if (user.role === "Admin") {
    const projects = await Project.find({}).select("_id teamId").lean();
    return {
      projectIds: projects.map((project) => project._id),
      teamIds: [...new Set(projects.map((project) => String(project.teamId)))]
    };
  }
  const teams = await Team.find({
    $or: [{ managerId: user.id }, { memberIds: user.id }]
  }).select("_id").lean();
  const teamIds = teams.map((team) => team._id);
  if (!teamIds.length) return { projectIds: [], teamIds: [] };
  const projects = await Project.find({ teamId: { $in: teamIds } }).select("_id").lean();
  return { projectIds: projects.map((project) => project._id), teamIds };
}

export async function getAnalyticsSummary(projectIds) {
  if (!projectIds.length) return { total: 0, open: 0, resolved: 0, duplicates: 0, byStatus: [] };
  const [total, byStatus] = await Promise.all([
    Bug.countDocuments({ projectId: { $in: projectIds } }),
    Bug.aggregate([
      { $match: { projectId: { $in: projectIds } } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ])
  ]);
  return {
    total,
    open: sumStatuses(byStatus, ACTIVE_BUG_STATUSES),
    resolved: sumStatuses(byStatus, RESOLVED_STATUSES),
    duplicates: sumStatuses(byStatus, ["duplicate"]),
    byStatus: byStatus.map(({ _id, count }) => ({ label: _id, count }))
  };
}

async function getDistribution(projectIds, field) {
  const rows = await Bug.aggregate([
    { $match: { projectId: { $in: projectIds } } },
    { $group: { _id: { $ifNull: [`$${field}`, "Uncategorized"] }, count: { $sum: 1 } } },
    { $sort: { count: -1, _id: 1 } }
  ]);
  return rows.map(({ _id, count }) => ({ label: _id, count }));
}

export async function getAnalyticsDistribution(projectIds) {
  if (!projectIds.length) return { category: [], severity: [], priority: [], status: [] };
  const [category, severity, priority, status] = await Promise.all([
    getDistribution(projectIds, "category"),
    getDistribution(projectIds, "severity"),
    getDistribution(projectIds, "priority"),
    getDistribution(projectIds, "status")
  ]);
  return { category, severity, priority, status };
}

export async function getAnalyticsTrends(projectIds, days, now = new Date()) {
  if (!projectIds.length) return [];
  const dayMs = 24 * 60 * 60 * 1000;
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const start = new Date(todayStart - ((days - 1) * dayMs));
  const end = new Date(todayStart + dayMs);
  const groupByUtcDate = {
    $group: {
      _id: { $dateToString: { format: "%Y-%m-%d", date: "$date", timezone: "UTC" } },
      count: { $sum: 1 }
    }
  };
  const [created, resolved] = await Promise.all([
    Bug.aggregate([
      { $match: { projectId: { $in: projectIds }, createdAt: { $gte: start, $lt: end } } },
      { $project: { date: "$createdAt" } },
      groupByUtcDate
    ]),
    Bug.aggregate([
      {
        $match: {
          projectId: { $in: projectIds },
          status: { $in: RESOLVED_STATUSES },
          resolvedAt: { $gte: start, $lt: end }
        }
      },
      { $project: { date: "$resolvedAt" } },
      groupByUtcDate
    ])
  ]);
  const createdByDate = new Map(created.map((item) => [item._id, item.count]));
  const resolvedByDate = new Map(resolved.map((item) => [item._id, item.count]));
  return Array.from({ length: days }, (_value, index) => {
    const date = new Date(start.getTime() + (index * dayMs)).toISOString().slice(0, 10);
    return {
      date,
      created: createdByDate.get(date) || 0,
      resolved: resolvedByDate.get(date) || 0
    };
  });
}

export async function getAnalyticsWorkload(projectIds, teamIds) {
  if (!projectIds.length) return { developers: [], unassignedActiveBugs: 0 };
  const [teams, activeBugs] = await Promise.all([
    Team.find({ _id: { $in: teamIds } }).select("memberIds").lean(),
    Bug.find({
      projectId: { $in: projectIds },
      status: { $in: ACTIVE_BUG_STATUSES }
    }).select("assigneeId priority").lean()
  ]);
  const userIds = new Set(teams.flatMap((team) => team.memberIds.map(String)));
  for (const bug of activeBugs) {
    if (bug.assigneeId) userIds.add(String(bug.assigneeId));
  }
  const developers = await User.find({
    _id: { $in: [...userIds] },
    role: "Developer"
  }).select("name capacity availability isActive").lean();
  const workloads = new Map();
  let unassignedActiveBugs = 0;
  for (const bug of activeBugs) {
    if (!bug.assigneeId) {
      unassignedActiveBugs += 1;
      continue;
    }
    const id = String(bug.assigneeId);
    const workload = workloads.get(id) || { activeBugs: 0, workloadPoints: 0 };
    workload.activeBugs += 1;
    workload.workloadPoints += workloadPointsForPriority(bug.priority);
    workloads.set(id, workload);
  }
  const rows = developers.map((developer) => {
    const workload = workloads.get(String(developer._id)) || { activeBugs: 0, workloadPoints: 0 };
    const capacity = Math.max(1, Number(developer.capacity) || 5);
    return {
      developer: {
        id: String(developer._id),
        name: developer.name,
        isActive: developer.isActive,
        availability: developer.availability
      },
      activeBugs: workload.activeBugs,
      workloadPoints: workload.workloadPoints,
      capacity,
      workloadRatio: Math.min(1, workload.workloadPoints / capacity)
    };
  });
  rows.sort((left, right) => right.workloadPoints - left.workloadPoints ||
    left.developer.name.toLowerCase().localeCompare(right.developer.name.toLowerCase()));
  return { developers: rows, unassignedActiveBugs };
}
