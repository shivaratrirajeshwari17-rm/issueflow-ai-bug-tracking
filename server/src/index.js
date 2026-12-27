import { createApp } from "./app.js";
import mongoose from "mongoose";
import { env } from "./config/env.js";

const port = env.port;
const app = createApp();

mongoose.connect(env.mongoUri).then(() => {
  app.listen(port, "0.0.0.0", () => {
    console.log(`IssueFlow Express listening on port ${port}`);
  });
}).catch(() => {
  console.error("MongoDB connection failed");
  process.exit(1);
});
