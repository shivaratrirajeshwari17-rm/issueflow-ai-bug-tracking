import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { env } from "./config/env.js";
import { User } from "./models/User.js";
import { Team } from "./models/Team.js";
import { Project } from "./models/Project.js";

await mongoose.connect(env.mongoUri);

await Promise.all([User.deleteMany({}), Team.deleteMany({}), Project.deleteMany({})]);

const passwordHash = await bcrypt.hash("DemoPass123!", 12);
const [, manager, developer, reporter] = await User.create([
  { name: "Admin User", email: "admin@issueflow.test", passwordHash, role: "Admin" },
  { name: "Maya Manager", email: "manager@issueflow.test", passwordHash, role: "Manager" },
  { name: "Dev User", email: "developer@issueflow.test", passwordHash, role: "Developer", skills: [{ category: "UI", level: 4 }, { category: "Backend", level: 5 }], capacity: 6 },
  { name: "Reporter User", email: "reporter@issueflow.test", passwordHash, role: "Reporter" }
]);

const team = await Team.create({ name: "Platform Team", managerId: manager.id, memberIds: [developer.id, reporter.id] });
await Project.create({ name: "IssueFlow Web", key: "WEB", teamId: team.id, description: "Demo web application project" });

console.log("Seeded demo users and project");
console.log("Credentials use password: DemoPass123!");
await mongoose.disconnect();
