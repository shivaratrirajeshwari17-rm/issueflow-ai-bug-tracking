import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { MongoMemoryServer } from "mongodb-memory-server";
import { User } from "./models/User.js";
import { Team } from "./models/Team.js";
import { Project } from "./models/Project.js";
import { login } from "./services/authService.js";

const mongo = await MongoMemoryServer.create();
await mongoose.connect(mongo.getUri());

await Promise.all([User.deleteMany({}), Team.deleteMany({}), Project.deleteMany({})]);
const passwordHash = await bcrypt.hash("DemoPass123!", 12);
const [, manager, developer, reporter] = await User.create([
  { name: "Admin User", email: "admin.verify@example.test", passwordHash, role: "Admin" },
  { name: "Manager User", email: "manager.verify@example.test", passwordHash, role: "Manager" },
  { name: "Developer User", email: "developer.verify@example.test", passwordHash, role: "Developer" },
  { name: "Reporter User", email: "reporter.verify@example.test", passwordHash, role: "Reporter" }
]);
const team = await Team.create({
  name: "Verified Team",
  managerId: manager.id,
  memberIds: [developer.id, reporter.id]
});
const project = await Project.create({
  name: "Verified Project",
  key: "VER",
  teamId: team.id,
  description: "Temporary MongoDB persistence verification"
});

const session = await login({ email: "admin.verify@example.test", password: "DemoPass123!" });
const persisted = await Promise.all([
  User.countDocuments(),
  Team.countDocuments(),
  Project.countDocuments(),
  User.findById(session.user.id).lean(),
  Team.findById(team.id).lean(),
  Project.findById(project.id).lean()
]);

console.log(JSON.stringify({
  mongodb: "connected",
  connection: mongoose.connection.readyState,
  login: session.accessToken ? "success" : "failed",
  counts: {
    users: persisted[0],
    teams: persisted[1],
    projects: persisted[2]
  },
  persistence: {
    user: Boolean(persisted[3]),
    team: Boolean(persisted[4]),
    project: Boolean(persisted[5])
  }
}, null, 2));

await mongoose.disconnect();
await mongo.stop();
