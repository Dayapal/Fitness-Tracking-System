import { createHash, randomBytes, randomUUID } from "node:crypto";
import { apiErrorResponseSchema, authResponseSchema, userResponseSchema } from "@repmetrics/shared";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import type { Connection } from "mongoose";
import request from "supertest";
import type { Response } from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDatabaseUri } from "../../tests/database.ts";
import { createApp } from "../src/app.ts";
import { createAuthService } from "../src/auth/service.ts";
import type { AuthService } from "../src/auth/service.ts";
import { openDatabase } from "../src/database.ts";

const uri = createTestDatabaseUri("api");
const origin = "http://127.0.0.1:5178";
const signingKey = randomBytes(32);
const password = randomBytes(24).toString("base64url");
const root = "/api/v1";

function input() {
  return { email: `${randomUUID()}@example.test`, displayName: "Training Account", password };
}

function cookieHeader(response: Response) {
  const cookies: unknown = response.headers["set-cookie"];
  if (!Array.isArray(cookies) || typeof cookies[0] !== "string")
    throw new Error("Expected refresh cookie.");
  return cookies[0];
}

function cookiePair(response: Response) {
  return cookieHeader(response).split(";", 1)[0] ?? "";
}

function authData(response: Response) {
  return authResponseSchema.parse(response.body).data;
}

function errorCode(response: Response) {
  return apiErrorResponseSchema.parse(response.body).error.code;
}

describe.skipIf(!uri)("authentication with a real MongoDB replica set", () => {
  let database: Connection | null;
  let service: AuthService;

  beforeAll(async () => {
    database = await openDatabase(uri);
    if (!database) throw new Error("Missing integration database.");
    service = await createAuthService(database, signingKey);
  }, 20_000);

  afterAll(async () => {
    if (!database) return;
    try {
      await database.dropDatabase();
    } finally {
      await database.close();
    }
  });

  function api(browserOrigin = origin, trustedProxyCidrs: string[] = []) {
    return request(
      createApp({
        checkReadiness: async () => true,
        logger: { info: vi.fn(), error: vi.fn() },
        authentication: { origin: browserOrigin, service },
        trustedProxyCidrs,
      }),
    );
  }

  it("normalizes registration, uses bcrypt and a digest, and returns only the public user DTO", async () => {
    const agent = api();
    const account = input();
    const response = await agent
      .post(`${root}/auth/register`)
      .set("Origin", origin)
      .send({
        ...account,
        email: ` ${account.email.toUpperCase()} `,
        displayName: " Training Account ",
      })
      .expect(201);
    const data = authData(response);
    expect(data.user).toMatchObject({
      email: account.email,
      displayName: account.displayName,
      preferences: { units: "metric", timezone: "UTC", theme: "system" },
    });
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(cookieHeader(response)).toContain("HttpOnly");
    expect(cookieHeader(response)).toContain("SameSite=Lax");
    expect(cookieHeader(response)).toContain("Path=/api/v1/auth");
    expect(cookieHeader(response)).not.toContain("Domain=");

    const stored = await database
      ?.collection<{ emailNormalized: string; passwordHash: string }>("users")
      .findOne({ emailNormalized: account.email });
    if (!stored) throw new Error("Registration was not persisted.");
    expect(bcrypt.getRounds(stored.passwordHash)).toBe(12);
    expect(await bcrypt.compare(password, stored.passwordHash)).toBe(true);
    const raw = cookiePair(response).split("=")[1] ?? "";
    const digest = createHash("sha256").update(raw).digest("hex");
    const token = await database?.collection("refreshTokens").findOne({ digest });
    expect(token).not.toBeNull();
    expect(JSON.stringify(token)).not.toContain(raw);
    expect(response.text).not.toContain(raw);

    const profile = await agent
      .get(`${root}/users/me`)
      .auth(data.accessToken, { type: "bearer" })
      .expect(200);
    expect(userResponseSchema.parse(profile.body).data).toEqual(data.user);
  });

  it("enforces normalized uniqueness and authenticates only valid credentials", async () => {
    const agent = api();
    const account = input();
    const results = await Promise.all([
      agent.post(`${root}/auth/register`).set("Origin", origin).send(account),
      agent
        .post(`${root}/auth/register`)
        .set("Origin", origin)
        .send({ ...account, email: account.email.toUpperCase() }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    const [existing, missing] = await Promise.all([
      agent
        .post(`${root}/auth/login`)
        .set("Origin", origin)
        .send({ email: account.email, password: "wrong" })
        .expect(401),
      agent
        .post(`${root}/auth/login`)
        .set("Origin", origin)
        .send({ email: input().email, password })
        .expect(401),
    ]);
    expect(errorCode(existing)).toBe("INVALID_CREDENTIALS");
    expect(errorCode(missing)).toBe(errorCode(existing));
    const login = await agent
      .post(`${root}/auth/login`)
      .set("Origin", origin)
      .send({ email: account.email.toUpperCase(), password })
      .expect(200);
    expect(authData(login).user.email).toBe(account.email);
  });

  it("checks origins and rejects unsupported or malformed auth submissions", async () => {
    const agent = api();
    for (const path of ["register", "login", "refresh", "logout"]) {
      const rejected = await agent
        .post(`${root}/auth/${path}`)
        .set("Origin", "http://127.0.0.1:9999")
        .expect(403);
      expect(errorCode(rejected)).toBe("ORIGIN_DENIED");
    }
    await agent.post(`${root}/auth/refresh`).expect(403);
    await agent
      .post(`${root}/auth/register`)
      .set("Origin", origin)
      .type("form")
      .send(input())
      .expect(415);
    const malformed = await agent
      .post(`${root}/auth/register`)
      .set("Origin", origin)
      .send({ ...input(), password: "é".repeat(37) })
      .expect(422);
    expect(apiErrorResponseSchema.parse(malformed.body).error.fieldErrors?.password).toBeDefined();
    await agent
      .post(`${root}/auth/register`)
      .set("Origin", origin)
      .send({ ...input(), ownerId: randomUUID() })
      .expect(422);
  });

  it("requires matching browser origins before parsing private writes and grants no cross-origin preflight", async () => {
    const agent = api();
    const registered = await agent
      .post(root + "/auth/register")
      .set("Origin", origin)
      .send(input())
      .expect(201);
    const { accessToken } = authData(registered);
    const profile = () => agent.patch(root + "/users/me").auth(accessToken, { type: "bearer" });
    const denied = await profile()
      .set("Origin", "https://external.example.test")
      .type("json")
      .send("{")
      .expect(403);
    expect(errorCode(denied)).toBe("ORIGIN_DENIED");
    const preflight = await agent
      .options(root + "/users/me")
      .set("Origin", "https://external.example.test")
      .set("Access-Control-Request-Method", "PATCH")
      .expect(403);
    expect(preflight.headers["access-control-allow-origin"]).toBeUndefined();
    expect(preflight.headers["access-control-allow-credentials"]).toBeUndefined();
    await profile()
      .set("Sec-Fetch-Site", "cross-site")
      .send({ displayName: "Unexpected" })
      .expect(403);
    await profile()
      .set("Origin", origin)
      .set("Sec-Fetch-Site", "same-origin")
      .send({ displayName: "Local fixture" })
      .expect(200);
    await profile().send({ displayName: "Direct fixture" }).expect(200);
    await profile()
      .send({ displayName: { value: "invalid type" } })
      .expect(422);
    await agent
      .get(root + "/users/me")
      .auth("a".repeat(2050), { type: "bearer" })
      .expect(401);
    await agent
      .get(root + "/workouts/%z")
      .auth(accessToken, { type: "bearer" })
      .expect(400);
  });

  it("shares the normalized account budget across allowed proxy clients and ignores forwarding by default", async () => {
    const agent = api(origin, ["127.0.0.1", "::1"]);
    const fixture = input();
    await agent
      .post(root + "/auth/register")
      .set("Origin", origin)
      .send(fixture)
      .expect(201);
    for (let attempt = 0; attempt < 12; attempt++) {
      const email = attempt % 2 ? fixture.email.toUpperCase() : fixture.email;
      await agent
        .post(root + "/auth/login")
        .set("Origin", origin)
        .set("X-Forwarded-For", "192.0.2." + (attempt + 1))
        .send({ email, password: "incorrect for test" })
        .expect(401);
    }
    const limited = await agent
      .post(root + "/auth/login")
      .set("Origin", origin)
      .set("X-Forwarded-For", "192.0.2.50")
      .send({ email: fixture.email, password: fixture.password })
      .expect(429);
    expect(errorCode(limited)).toBe("RATE_LIMITED");
    expect(limited.headers["ratelimit"]).toContain("login-account");
    await agent
      .post(root + "/auth/login")
      .set("Origin", origin)
      .set("X-Forwarded-For", "192.0.2.50")
      .send({ email: input().email, password })
      .expect(401);

    const direct = api();
    for (let attempt = 0; attempt < 11; attempt++) {
      const response = await direct
        .post(root + "/auth/login")
        .set("Origin", origin)
        .set("X-Forwarded-For", "192.0.2." + (attempt + 1))
        .send({ email: "invalid" })
        .expect(attempt < 10 ? 422 : 429);
      expect(response.headers["retry-after"] !== undefined).toBe(attempt === 10);
    }
  }, 30_000);

  it("keeps cookie-only requests out of private account and training APIs", async () => {
    const agent = api();
    const registered = await agent
      .post(root + "/auth/register")
      .set("Origin", origin)
      .send(input())
      .expect(201);
    const id = authData(registered).user.id;
    const cookie = cookiePair(registered);
    const requests = [
      agent.get(root + "/users/me"),
      agent.get(root + "/users/me/export?format=json"),
      agent.post(root + "/users/me/password"),
      agent.delete(root + "/users/me"),
      agent.get(root + "/exercises"),
      agent.get(root + "/exercises/" + id + "/performance"),
      agent.get(root + "/workouts/active"),
      agent.get(root + "/workouts/" + id),
      agent.get(root + "/analytics/overview"),
      agent.get(root + "/records/timeline"),
      agent.get(root + "/templates"),
      agent.post(root + "/templates/" + id + "/start"),
      agent.get(root + "/goals"),
      agent.get(root + "/achievements"),
    ];
    for (const pending of requests) {
      const response = await pending.set("Cookie", cookie).set("Origin", origin).expect(401);
      expect(errorCode(response)).toBe("UNAUTHORIZED");
    }
  });

  it("requires Bearer authentication and scopes profile reads to the session owner", async () => {
    const agent = api();
    const responses = await Promise.all(
      [input(), input()].map((account) =>
        agent.post(`${root}/auth/register`).set("Origin", origin).send(account).expect(201),
      ),
    );
    const [firstResponse, secondResponse] = responses;
    if (!firstResponse || !secondResponse) throw new Error("Expected two accounts.");
    const first = authData(firstResponse);
    const second = authData(secondResponse);
    expect(first.user.id).not.toBe(second.user.id);
    const anonymous = await agent.get(`${root}/users/me`).expect(401);
    expect(anonymous.headers["www-authenticate"]).toBe("Bearer");
    await agent.get(`${root}/users/me`).set("Cookie", cookiePair(firstResponse)).expect(401);
    const own = await agent
      .get(`${root}/users/me`)
      .query({ ownerId: second.user.id })
      .auth(first.accessToken, { type: "bearer" })
      .expect(200);
    expect(userResponseSchema.parse(own.body).data.id).toBe(first.user.id);
  });

  it("rotates once under concurrent refresh and revokes the family when an old token is reused later", async () => {
    const agent = api();
    const registered = await agent
      .post(`${root}/auth/register`)
      .set("Origin", origin)
      .send(input())
      .expect(201);
    const previous = cookiePair(registered);
    const refresh = (cookie: string) =>
      agent.post(`${root}/auth/refresh`).set("Origin", origin).set("Cookie", cookie);
    const responses = await Promise.all([refresh(previous), refresh(previous)]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const rotated = responses.find((response) => response.status === 200);
    const raced = responses.find((response) => response.status === 409);
    if (!rotated || !raced) throw new Error("Expected one successful rotation.");
    expect(errorCode(raced)).toBe("REFRESH_IN_PROGRESS");
    expect(raced.headers["set-cookie"]).toBeUndefined();
    expect(cookiePair(rotated)).not.toBe(previous);
    await agent
      .get(`${root}/users/me`)
      .auth(authData(rotated).accessToken, { type: "bearer" })
      .expect(200);
    const digest = createHash("sha256")
      .update(previous.split("=")[1] ?? "")
      .digest("hex");
    await database
      ?.collection("refreshTokens")
      .updateOne({ digest }, { $set: { consumedAt: new Date(Date.now() - 10_000) } });
    await refresh(previous).expect(401);
    await refresh(cookiePair(rotated)).expect(401);
    await agent
      .get(`${root}/users/me`)
      .auth(authData(rotated).accessToken, { type: "bearer" })
      .expect(401);
  });

  it("clears the cookie, revokes issued access, and treats logout as idempotent", async () => {
    const agent = api();
    const registered = await agent
      .post(`${root}/auth/register`)
      .set("Origin", origin)
      .send(input())
      .expect(201);
    const cookie = cookiePair(registered);
    const ended = await agent
      .post(`${root}/auth/logout`)
      .set("Origin", origin)
      .set("Cookie", cookie)
      .expect(204);
    expect(cookieHeader(ended)).toMatch(/^repmetrics_refresh=;/);
    expect(cookieHeader(ended)).toContain("Path=/api/v1/auth");
    await agent
      .get(`${root}/users/me`)
      .auth(authData(registered).accessToken, { type: "bearer" })
      .expect(401);
    await agent
      .post(`${root}/auth/refresh`)
      .set("Origin", origin)
      .set("Cookie", cookie)
      .expect(401);
    await agent.post(`${root}/auth/logout`).set("Origin", origin).set("Cookie", cookie).expect(204);
  });

  it("rejects expired JWTs and sessions, even while session rows still exist", async () => {
    const agent = api();
    const registered = await agent
      .post(`${root}/auth/register`)
      .set("Origin", origin)
      .send(input())
      .expect(201);
    const data = authData(registered);
    const access = jwt.decode(data.accessToken);
    if (!access || typeof access === "string" || typeof access.sid !== "string")
      throw new Error("Missing session claim.");
    const expired = jwt.sign({ sid: access.sid }, signingKey, {
      algorithm: "HS256",
      issuer: "repmetrics",
      audience: "repmetrics-web",
      subject: data.user.id,
      expiresIn: -1,
    });
    await agent.get(`${root}/users/me`).auth(expired, { type: "bearer" }).expect(401);
    const invalidTiming = jwt.sign({ sid: access.sid }, signingKey, {
      algorithm: "HS256",
      issuer: "repmetrics",
      audience: "repmetrics-web",
      subject: data.user.id,
      expiresIn: 601,
    });
    await agent.get(`${root}/users/me`).auth(invalidTiming, { type: "bearer" }).expect(401);
    const wrongAudience = jwt.sign({ sid: access.sid }, signingKey, {
      algorithm: "HS256",
      issuer: "repmetrics",
      audience: "other-fixture-client",
      subject: data.user.id,
      expiresIn: 300,
    });
    await agent.get(`${root}/users/me`).auth(wrongAudience, { type: "bearer" }).expect(401);
    await database
      ?.collection("authSessions")
      .updateOne(
        { _id: new Types.ObjectId(access.sid) },
        { $set: { expiresAt: new Date(Date.now() - 1000) } },
      );
    await agent.get(`${root}/users/me`).auth(data.accessToken, { type: "bearer" }).expect(401);
    await agent
      .post(`${root}/auth/refresh`)
      .set("Origin", origin)
      .set("Cookie", cookiePair(registered))
      .expect(401);
  });

  it("uses Secure cookies on HTTPS and rate limits repeated login requests", async () => {
    const httpsOrigin = "https://repmetrics.example.test";
    const agent = api(httpsOrigin);
    const response = await agent
      .post(`${root}/auth/register`)
      .set("Origin", httpsOrigin)
      .send(input())
      .expect(201);
    expect(cookieHeader(response)).toMatch(/^__Secure-repmetrics_refresh=/);
    expect(cookieHeader(response)).toMatch(/; Secure(?:;|$)/);

    for (let count = 0; count < 10; count++) {
      await agent
        .post(`${root}/auth/login`)
        .set("Origin", httpsOrigin)
        .send({ email: "not-an-email", password })
        .expect(422);
    }
    const blocked = await agent
      .post(`${root}/auth/login`)
      .set("Origin", httpsOrigin)
      .send({ email: "not-an-email", password })
      .expect(429);
    expect(errorCode(blocked)).toBe("RATE_LIMITED");
    expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
  });

  it("validates and isolates preference updates, with idempotent onboarding completion", async () => {
    const agent = api();
    const accounts = await Promise.all(
      [input(), input()].map((account) =>
        agent.post(`${root}/auth/register`).set("Origin", origin).send(account).expect(201),
      ),
    );
    const [first, second] = accounts.map(authData);
    if (!first || !second) throw new Error("Expected two accounts.");
    const preference = { units: "imperial", timezone: "America/New_York", theme: "dark" };
    const patchMe = (body: object) =>
      agent.patch(`${root}/users/me`).auth(first.accessToken, { type: "bearer" }).send(body);

    await agent.patch(`${root}/users/me`).send({ preferences: preference }).expect(401);
    await patchMe({ ownerId: second.user.id, preferences: preference }).expect(422);
    await patchMe({ preferences: { timezone: "Moon/Base" } }).expect(422);
    await patchMe({ preferences: { timezone: "+05:30" } }).expect(422);
    await patchMe({ completeOnboarding: true, preferences: { theme: "dark" } }).expect(422);

    const complete = await patchMe({ completeOnboarding: true, preferences: preference }).expect(
      200,
    );
    const onboarded = userResponseSchema.parse(complete.body).data;
    expect(onboarded.onboardedAt).toBeTruthy();
    expect(onboarded.preferences).toEqual(preference);

    const changed = await patchMe({ preferences: { units: "metric" } }).expect(200);
    expect(userResponseSchema.parse(changed.body).data.preferences).toEqual({
      ...preference,
      units: "metric",
    });
    const replay = await patchMe({ completeOnboarding: true, preferences: preference }).expect(200);
    const replayUser = userResponseSchema.parse(replay.body).data;
    expect(replayUser.onboardedAt).toBe(onboarded.onboardedAt);
    expect(replayUser.preferences.units).toBe("metric");

    const other = await agent
      .get(`${root}/users/me`)
      .auth(second.accessToken, { type: "bearer" })
      .expect(200);
    expect(userResponseSchema.parse(other.body).data).toEqual(second.user);
  });
});
