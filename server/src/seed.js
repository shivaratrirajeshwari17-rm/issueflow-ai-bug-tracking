import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { env } from "./config/env.js";
import { User } from "./models/User.js";
import { Team } from "./models/Team.js";
import { Project } from "./models/Project.js";
import { Bug } from "./models/Bug.js";
import { Counter } from "./models/Counter.js";
import { Comment } from "./models/Comment.js";
import { Activity } from "./models/Activity.js";

await mongoose.connect(env.mongoUri);

await Promise.all([User.deleteMany({}), Team.deleteMany({}), Project.deleteMany({}), Bug.deleteMany({}), Counter.deleteMany({}), Comment.deleteMany({}), Activity.deleteMany({})]);

const passwordHash = await bcrypt.hash("DemoPass123!", 12);
const [, manager, developer, reporter] = await User.create([
  { name: "Admin User", email: "admin@issueflow.test", passwordHash, role: "Admin" },
  { name: "Maya Manager", email: "manager@issueflow.test", passwordHash, role: "Manager" },
  { name: "Dev User", email: "developer@issueflow.test", passwordHash, role: "Developer", skills: [{ category: "UI", level: 4 }, { category: "Backend", level: 5 }], capacity: 6 },
  { name: "Reporter User", email: "reporter@issueflow.test", passwordHash, role: "Reporter" }
]);

const team = await Team.create({ name: "Platform Team", managerId: manager.id, memberIds: [developer.id, reporter.id] });
const project = await Project.create({ name: "IssueFlow Web", key: "WEB", teamId: team.id, description: "Demo web application project" });
await Counter.create({ projectId: project.id, sequence: 2 });
const [openBug, assignedBug] = await Bug.create([
  { key: "WEB-1", projectId: project.id, title: "Login button does not respond", description: "The login button remains inactive after valid credentials are submitted.", errorMessage: "", stepsToReproduce: ["Open login", "Enter demo credentials", "Submit"], expected: "User is signed in", actual: "Nothing happens", environment: { os: "Windows", browser: "Chrome", appVersion: "1.0" }, status: "open", category: "Authentication", severity: "major", priority: "P1", ai: { status: "pending" }, reporterId: reporter.id },
  { key: "WEB-2", projectId: project.id, title: "Dashboard chart overlaps navigation", description: "The analytics chart overlaps the app navigation on narrow screens.", stepsToReproduce: ["Open analytics", "Resize below 768px"], expected: "Responsive layout", actual: "Chart overlaps navigation", environment: { os: "Windows", browser: "Chrome", appVersion: "1.0" }, status: "assigned", category: "UI", severity: "moderate", priority: "P2", ai: { status: "pending" }, reporterId: reporter.id, assigneeId: developer.id }
]);
await Comment.create({ bugId: openBug.id, authorId: reporter.id, body: "I reproduced this in Chrome." });
await Activity.create([
  { bugId: openBug.id, actorId: reporter.id, action: "created", to: "open", meta: { key: openBug.key } },
  { bugId: assignedBug.id, actorId: manager.id, action: "assigned", to: "assigned", meta: { assigneeId: developer.id } }
]);

console.log("Seeded demo users and project");
console.log("Credentials use password: DemoPass123!");
await mongoose.disconnect();
