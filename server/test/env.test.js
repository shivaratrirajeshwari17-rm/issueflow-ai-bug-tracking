import { describe, expect, it } from "vitest";
import { createEnvironment } from "../src/config/env.js";

const secureProductionSecrets = {
  NODE_ENV: "production",
  JWT_ACCESS_SECRET: "access-secret-value-that-is-at-least-32-chars",
  JWT_REFRESH_SECRET: "refresh-secret-value-that-is-at-least-32-chars",
  INTERNAL_API_KEY: "internal-key-value-that-is-at-least-32-chars"
};

describe("production environment secrets", () => {
  it("rejects omitted or defaulted production secrets", () => {
    expect(() => createEnvironment({ NODE_ENV: "production" }))
      .toThrow(/Production requires distinct secrets/);
  });

  it("rejects short or reused production secrets", () => {
    expect(() => createEnvironment({
      ...secureProductionSecrets,
      JWT_ACCESS_SECRET: "short"
    })).toThrow(/JWT_ACCESS_SECRET/);

    expect(() => createEnvironment({
      ...secureProductionSecrets,
      INTERNAL_API_KEY: secureProductionSecrets.JWT_ACCESS_SECRET
    })).toThrow(/distinct secrets/);
  });

  it("accepts distinct, sufficiently long production secrets", () => {
    expect(createEnvironment(secureProductionSecrets).nodeEnv).toBe("production");
  });
});
