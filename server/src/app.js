import express from "express";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "1mb" }));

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
        mongodb: "not-connected"
      },
      timestamp: new Date().toISOString()
    });
  });

  return app;
}
