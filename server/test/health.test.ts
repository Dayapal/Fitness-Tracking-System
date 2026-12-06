import { apiErrorResponseSchema, healthResponseSchema } from "@repmetrics/shared";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.ts";

function setup(ready = true, production = false) {
  const logger = { info: vi.fn(), error: vi.fn() };
  const checkReadiness = vi.fn().mockResolvedValue(ready);
  const app = createApp({ checkReadiness, logger, production });
  return { api: request(app), checkReadiness, logger };
}

describe("GET /api/v1/health", () => {
  it("reports liveness independently of MongoDB and sets request metadata", async () => {
    const { api, checkReadiness, logger } = setup(false);
    const response = await api.get("/api/v1/health?source=private-value").expect(200);
    expect(healthResponseSchema.parse(response.body)).toEqual({ data: { status: "ok" } });
    expect(response.headers["x-request-id"]).toMatch(/^[a-f0-9-]{36}$/);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-powered-by"]).toBeUndefined();
    expect(checkReadiness).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({ route: "/api/v1/health", status: 200 }),
    );
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain("private-value");
  });

  it("returns a success envelope when the readiness probe succeeds", async () => {
    const { api, checkReadiness } = setup();
    const response = await api.get("/api/v1/health/ready").expect(200);
    expect(healthResponseSchema.parse(response.body)).toEqual({ data: { status: "ok" } });
    expect(checkReadiness).toHaveBeenCalledOnce();
  });

  it("reports unavailable readiness with the matching request ID", async () => {
    const { api } = setup(false);
    const response = await api.get("/api/v1/health/ready").expect(503);
    expect(apiErrorResponseSchema.parse(response.body)).toEqual({
      error: {
        code: "SERVICE_UNAVAILABLE",
        message: "The database is unavailable.",
        requestId: response.headers["x-request-id"],
      },
    });
  });

  it("returns JSON errors on unimplemented API versions and malformed JSON", async () => {
    const { api } = setup();
    const missing = await api.get("/api/v2/health").expect(404);
    expect(apiErrorResponseSchema.parse(missing.body).error.code).toBe("NOT_FOUND");

    const malformed = await api.post("/api/v1/example").type("json").send("{").expect(400);
    expect(apiErrorResponseSchema.parse(malformed.body).error.code).toBe("BAD_REQUEST");
  });

  it("does not expose unexpected errors returned by the readiness probe", async () => {
    const { api, checkReadiness } = setup();
    checkReadiness.mockRejectedValueOnce(new Error("private error detail"));
    const response = await api.get("/api/v1/health/ready").expect(500);
    expect(apiErrorResponseSchema.parse(response.body).error.code).toBe("INTERNAL_ERROR");
    expect(response.text).not.toContain("private error detail");
  });

  it("keeps response policies same-origin and enables transport upgrades in production", async () => {
    const local = await setup()
      .api.get("/api/v1/health")
      .set("Origin", "https://external.example.test")
      .expect(200);
    const live = await setup(true, true).api.get("/api/v1/health").expect(200);
    const policy = String(local.headers["content-security-policy"]);
    for (const directive of [
      "default-src 'self'",
      "script-src 'self'",
      "script-src-attr 'none'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "base-uri 'none'",
    ])
      expect(policy.split(";")).toContain(directive);
    expect(policy).not.toContain("upgrade-insecure-requests");
    expect(local.headers["access-control-allow-origin"]).toBeUndefined();
    expect(local.headers["access-control-allow-credentials"]).toBeUndefined();
    expect(local.headers["strict-transport-security"]).toBeUndefined();
    expect(local.headers["x-frame-options"]).toBe("DENY");
    expect(local.headers["referrer-policy"]).toBe("no-referrer");
    expect(live.headers["strict-transport-security"]).toBe("max-age=31536000");
    expect(live.headers["content-security-policy"]).toContain("upgrade-insecure-requests");
  });

  it("limits request bodies and records only bounded request metadata", async () => {
    const { api, logger } = setup();
    const trace = "private-fixture-marker";
    const response = await api
      .post("/api/v1/example?detail=" + trace)
      .set("Cookie", "fixture=" + trace)
      .set("Authorization", "Bearer " + trace)
      .send({ notes: trace.repeat(5_000) })
      .expect(413);
    expect(apiErrorResponseSchema.parse(response.body).error.code).toBe("PAYLOAD_TOO_LARGE");
    const log = logger.info.mock.calls.at(-1)?.[0];
    expect(Object.keys(log).sort()).toEqual([
      "durationMs",
      "event",
      "method",
      "requestId",
      "route",
      "status",
    ]);
    expect(log).toMatchObject({ event: "http_request", method: "POST", status: 413 });
    expect(JSON.stringify([log, response.body])).not.toContain(trace);
    const compressed = await api
      .post("/api/v1/example")
      .set("Content-Encoding", "gzip")
      .send({ notes: "fixture" })
      .expect(415);
    expect(apiErrorResponseSchema.parse(compressed.body).error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
    const withWorkoutBudget = await api
      .patch("/api/v1/workouts/" + "1".repeat(24))
      .send({ notes: "x".repeat(70_000) })
      .expect(503);
    expect(apiErrorResponseSchema.parse(withWorkoutBudget.body).error.code).toBe(
      "AUTH_UNAVAILABLE",
    );
    const missing = await api.get("/api/v2/workouts").expect(404);
    expect(missing.headers["cache-control"]).toBe("no-store");
  });
});
