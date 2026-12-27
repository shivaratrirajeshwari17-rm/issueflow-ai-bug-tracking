import { Project } from "../models/Project.js";
import { Team } from "../models/Team.js";

export async function canAccessProject(user, projectId) {
  if (user.role === "Admin") return true;
  const project = await Project.findById(projectId);
  if (!project) return false;
  const team = await Team.findById(project.teamId);
  if (!team) return false;
  return String(team.managerId) === String(user.id) || team.memberIds.map(String).includes(String(user.id));
}
