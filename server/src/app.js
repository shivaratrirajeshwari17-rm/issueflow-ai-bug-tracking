import express from "express";
import crypto from "crypto";
import mongoose from "mongoose";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import authRoutes from "./routes/authRoutes.js";
import usersRoutes from "./routes/usersRoutes.js";
import teamsRoutes from "./routes/teamsRoutes.js";
import projectsRoutes from "./routes/projectsRoutes.js";
import bugsRoutes from "./routes/bugsRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import { env } from "./config/env.js";
import { errorHandler, notFound } from "./middleware/error.js";

export function createRequestId(request, response, next) {
  request.requestId = request.headers["x-request-id"] || crypto.randomUUID();
  response.setHeader("x-request-id", request.requestId);
  next();
}

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(createRequestId);
  app.use(cookieParser());
  app.use(express.json({ limit: "1mb" }));
  app.use("/api/v1/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: "draft-8", legacyHeaders: false }), authRoutes);
  app.use("/api/v1/users", usersRoutes);
  app.use("/api/v1/teams", teamsRoutes);
  app.use("/api/v1/projects", projectsRoutes);
  app.use("/api/v1/bugs", bugsRoutes);
  app.use("/api/v1/analytics", analyticsRoutes);

  app.get("/api/v1/health", (_request, response) => {
    response.json({
      status: "ok",
      service: "express",
      timestamp: new Date().toISOString()
    });
  });

  app.get("/api/v1/ready", (_request, response) => {
    response.json({
      status: "ok",
      service: "express",
      dependencies: {
        mongodb: mongoose.connection.readyState === 1 ? "connected" : "not-connected"
      },
      timestamp: new Date().toISOString()
    });
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
