import { describe, expect, it } from "vitest";
import { runtimeConfig } from "../src/runtime-config.js";

const production = {
  NODE_ENV: "production",
  APP_ORIGIN: "https://daymark.example.test",
  MONGO_URI: "mongodb+srv://cluster.example.test/daymark",
  JWT_SECRET: "synthetic-test-secret-32-characters",
  PORT: "10000",
  TRUST_PROXY: "1",
};

describe("deployment configuration", () => {
  it("reads the production HTTPS origin, Render port, and proxy hop count", () => {
    expect(runtimeConfig(production)).toMatchObject({
      production: true,
      origin: production.APP_ORIGIN,
      port: 10000,
      trustProxy: 1,
    });
  });

  it.each([
    ["APP_ORIGIN", ""],
    ["APP_ORIGIN", "https://daymark.example.test/"],
    ["APP_ORIGIN", "https://daymark.example.test/settings"],
    ["APP_ORIGIN", "http://daymark.example.test"],
    ["MONGO_URI", ""],
    ["MONGO_URI", "https://cluster.example.test"],
    ["JWT_SECRET", ""],
    ["PORT", "0"],
    ["TRUST_PROXY", "all"],
  ])("fails fast for invalid %s", (key, value) => {
    expect(() => runtimeConfig({ ...production, [key]: value })).toThrow(key);
  });

  it("rejects demo mode in production and allows it in development", () => {
    expect(() => runtimeConfig(production, { demo: true })).toThrow(
      "Demo mode",
    );
    expect(runtimeConfig({}, { demo: true })).toMatchObject({
      production: false,
      origin: "http://localhost:5173",
      port: 5000,
    });
  });
});
