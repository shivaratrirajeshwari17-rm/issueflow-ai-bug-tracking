import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";

describe("health endpoints", () => {
  it("reports Express health", async () => {
    const response = await request(createApp()).get("/api/v1/health");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
    expect(response.body.service).toBe("express");
  });

  it("reports readiness", async () => {
    const response = await request(createApp()).get("/api/v1/ready");

    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });
});
