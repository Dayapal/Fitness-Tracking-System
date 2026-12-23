import { randomBytes, randomUUID } from "node:crypto";
import { apiErrorResponseSchema, authResponseSchema, userResponseSchema } from "@repmetrics/shared";
import { workoutHistoryResponseSchema } from "@repmetrics/shared/workouts";
import { Types } from "mongoose";
import type { Connection } from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDatabaseUri } from "../../tests/database.ts";
import { createApp } from "../src/app.ts";
import { digestToken } from "../src/auth/credentials.ts";
import { purgeDeletedAccounts } from "../src/auth/deletion.ts";
import { createAuthService } from "../src/auth/service.ts";
import { openDatabase } from "../src/database.ts";
import { exerciseCatalog } from "../src/exercises/catalog.ts";
import { importExerciseCatalog } from "../src/exercises/seed.ts";
import { createExerciseService } from "../src/exercises/service.ts";
import type { ExerciseService } from "../src/exercises/service.ts";
import { createPlanningService } from "../src/planning/service.ts";
import type { PlanningService } from "../src/planning/service.ts";
import { createWorkoutService } from "../src/workouts/service.ts";
import type { WorkoutService } from "../src/workouts/service.ts";

const uri = createTestDatabaseUri("api");
const origin = "http://127.0.0.1:5178";
const root = "/api/v1";
const code = (body: unknown) => apiErrorResponseSchema.parse(body).error.code;
const password = () => randomBytes(24).toString("base64url");

describe.skipIf(!uri)("account settings with a real MongoDB replica set", () => {
  let database: Connection;
  let api: ReturnType<typeof request>;
  let workouts: WorkoutService;
  let exercises: ExerciseService;
  let planning: PlanningService;
  const delivered = new Map<string, string>();

  beforeAll(async () => {
    const connection = await openDatabase(uri);
    if (!connection) throw new Error("Missing integration database.");
    database = connection;
    const authentication = {
      origin,
      service: await createAuthService(database, randomBytes(32), async ({ email, token }) => {
        delivered.set(email, token);
      }),
    };
    exercises = await createExerciseService(database);
    workouts = await createWorkoutService(database);
    planning = await createPlanningService(database, workouts);
    await importExerciseCatalog(database);
    api = request(
      createApp({
        checkReadiness: async () => true,
        logger: { info: vi.fn(), error: vi.fn() },
        authentication,
        exercises,
        workouts,
        planning,
      }),
    );
  }, 45_000);

  afterAll(async () => {
    if (!database) return;
    try {
      await database.dropDatabase();
    } finally {
      await database.close();
    }
  });

  async function account() {
    const input = {
      email: randomUUID() + "@example.test",
      password: password(),
      displayName: "Settings fixture",
    };
    const response = await api
      .post(root + "/auth/register")
      .set("Origin", origin)
      .send(input)
      .expect(201);
    const { data } = authResponseSchema.parse(response.body);
    return { ...data, input };
  }

  function profile(token: string) {
    return api.get(root + "/users/me").auth(token, { type: "bearer" });
  }

  function login(email: string, value: string) {
    return api
      .post(root + "/auth/login")
      .set("Origin", origin)
      .send({ email, password: value });
  }

  it("updates the display name independently of preferences and revokes all sessions on password change", async () => {
    const owner = await account();
    const otherSession = await login(owner.input.email, owner.input.password).expect(200);
    const { data: other } = authResponseSchema.parse(otherSession.body);
    const patch = (input: object) =>
      api
        .patch(root + "/users/me")
        .auth(owner.accessToken, { type: "bearer" })
        .send(input);
    await patch({
      preferences: { units: "imperial", timezone: "America/New_York", theme: "dark" },
    }).expect(200);
    await patch({ displayName: "  Strength Journal  ", email: "other@example.test" }).expect(422);
    await patch({ displayName: "  Strength Journal  " }).expect(200);
    const response = await profile(other.accessToken).expect(200);
    expect(userResponseSchema.parse(response.body).data).toMatchObject({
      displayName: "Strength Journal",
      email: owner.input.email,
      preferences: { units: "imperial", timezone: "America/New_York", theme: "dark" },
    });

    const next = password();
    const change = (currentPassword: string, requestOrigin: string) =>
      api
        .post(root + "/users/me/password")
        .set("Origin", requestOrigin)
        .auth(owner.accessToken, { type: "bearer" })
        .send({ currentPassword, password: next });
    await change(owner.input.password, "https://example.test").expect(403);
    expect(code((await change("incorrect", origin).expect(403)).body)).toBe("INVALID_PASSWORD");
    await change(owner.input.password, origin).expect(204);
    await profile(owner.accessToken).expect(401);
    await profile(other.accessToken).expect(401);
    await login(owner.input.email, owner.input.password).expect(401);
    await login(owner.input.email, next).expect(200);
  });

  it("acknowledges recovery uniformly, keeps only a digest, and consumes a reset token once under concurrent requests", async () => {
    const owner = await account();
    const forgot = (email: string) =>
      api
        .post(root + "/auth/password/forgot")
        .set("Origin", origin)
        .send({ email });
    const known = await forgot(owner.input.email).expect(202);
    const missing = await forgot(randomUUID() + "@example.test").expect(202);
    expect(known.text).toBe(missing.text);
    const raw = await vi.waitFor(() => {
      const deliveredToken = delivered.get(owner.input.email);
      if (!deliveredToken) throw new Error("Recovery fixture was not delivered.");
      return deliveredToken;
    });
    delivered.delete(owner.input.email);
    const tokens = database.collection("passwordResetTokens");
    const stored = await tokens.findOne({ ownerId: new Types.ObjectId(owner.user.id) });
    expect(stored?.digest === digestToken(raw)).toBe(true);
    expect(JSON.stringify(stored).includes(raw)).toBe(false);

    const next = password();
    const reset = (token: string) =>
      api
        .post(root + "/auth/password/reset")
        .set("Origin", origin)
        .send({ token, password: next });
    const expired = randomBytes(32).toString("base64url");
    await tokens.insertOne({
      ownerId: new Types.ObjectId(owner.user.id),
      digest: digestToken(expired),
      expiresAt: new Date(1),
    });
    expect(code((await reset(expired).expect(422)).body)).toBe("INVALID_RESET_TOKEN");
    const results = await Promise.all([reset(raw), reset(raw)]);
    expect(results.map(({ status }) => status).sort()).toEqual([204, 422]);
    expect(await tokens.countDocuments({ ownerId: new Types.ObjectId(owner.user.id) })).toBe(0);
    await profile(owner.accessToken).expect(401);
    await login(owner.input.email, owner.input.password).expect(401);
    await login(owner.input.email, next).expect(200);
  }, 30_000);

  it("streams safe owner-only exports, searches snapshots, and resumes an interrupted account purge", async () => {
    const owner = await account();
    const foreign = await account();
    const ownerId = new Types.ObjectId(owner.user.id);
    const custom = await exercises.create(owner.user.id, {
      name: "Private exercise fixture",
      category: "compound",
      difficulty: "beginner",
      primaryMuscle: "chest",
      secondaryMuscles: ["triceps"],
      equipment: ["barbell"],
      instructions: ["Practice a controlled press."],
      measurementType: "weighted",
    });
    await exercises.archive(owner.user.id, custom.id);
    const goalInput = {
      name: "Consistency fixture",
      type: "consistencyDays",
      target: 2,
      windowStart: "2025-01-01",
      windowEndExclusive: "2025-01-08",
    } as const;
    const goal = await planning.goals.create(owner.user.id, "UTC", goalInput);
    const fixture = await planning.templates.create(owner.user.id, { starterKey: "push-day" });
    const draft = await planning.templates.start(owner.user.id, fixture.id, randomUUID());
    const title = '=1+2,"training"';
    const exercisesInput = draft.exercises.map(({ entryId, exerciseId, sets }) => ({
      entryId,
      exerciseId,
      sets,
    }));
    const firstSet = exercisesInput[0]?.sets[0];
    if (!firstSet) throw new Error("Missing development fixture set.");
    Object.assign(firstSet, { completed: true, loadGrams: 50_000 });
    const edited = await workouts.update(owner.user.id, draft.id, {
      revision: draft.revision,
      title,
      notes: '\t@fixture\r\n"second line"',
      exercises: exercisesInput,
    });
    const completed = await workouts.complete(
      owner.user.id,
      draft.id,
      randomUUID(),
      edited.revision,
    );
    const namedDraft = "Draft fixture excluded from CSV";
    await workouts.create(owner.user.id, randomUUID(), { title: namedDraft });
    await workouts.create(foreign.user.id, randomUUID(), { title: "Unrelated private fixture" });
    expect((await planning.awards.list(owner.user.id, { limit: 25 })).data.length).toBeGreaterThan(
      0,
    );

    const history = (token: string, q: string) =>
      api
        .get(root + "/workouts")
        .auth(token, { type: "bearer" })
        .query({ q })
        .expect(200);
    const result = await history(owner.accessToken, "BENCH   PRESS");
    expect(workoutHistoryResponseSchema.parse(result.body).data.map(({ id }) => id)).toEqual([
      completed.id,
    ]);
    expect(
      workoutHistoryResponseSchema.parse((await history(foreign.accessToken, "bench press")).body)
        .data,
    ).toEqual([]);
    expect(
      workoutHistoryResponseSchema.parse((await history(owner.accessToken, ".*")).body).data,
    ).toEqual([]);

    const getExport = (format: string) =>
      api
        .get(root + "/users/me/export")
        .query({ format })
        .auth(owner.accessToken, { type: "bearer" });
    await api.get(root + "/users/me/export?format=json").expect(401);
    await getExport("html").expect(422);
    const csv = await getExport("csv").expect(200);
    expect(csv.headers["content-disposition"]).toContain("repmetrics.csv");
    expect(csv.headers["cache-control"]).toBe("no-store");
    expect(csv.text).toContain('"\'=1+2,""training"""');
    expect(csv.text).toContain('"\'\t@fixture\r\n""second line"""');
    expect(csv.text).toContain(",50000,");
    expect(csv.text).not.toContain(namedDraft);
    const json = await getExport("json").expect(200);
    expect(json.headers["content-disposition"]).toContain("repmetrics.json");
    expect(json.body).toMatchObject({
      schemaVersion: 1,
      profile: { id: owner.user.id },
      templates: [{ id: fixture.id }],
      exercises: [{ id: custom.id, archivedAt: expect.any(String) }],
      goals: [{ id: goal.id, name: goalInput.name }],
    });
    expect(json.text).toContain(namedDraft);
    expect(json.text).not.toMatch(
      /Unrelated private fixture|passwordHash|authSessions|refreshTokens|evidenceRevision/,
    );

    const remove = (value: string) =>
      api
        .delete(root + "/users/me")
        .set("Origin", origin)
        .auth(owner.accessToken, { type: "bearer" })
        .send({ password: value });
    await remove("incorrect").expect(403);
    await profile(owner.accessToken).expect(200);
    await database.collection("idempotencyReceipts").insertMany(
      Array.from({ length: 201 }, () => ({
        ownerId,
        key: randomUUID(),
        expiresAt: new Date(Date.now() + 60_000),
      })),
    );
    await remove(owner.input.password).expect(202);
    await profile(owner.accessToken).expect(401);
    await login(owner.input.email, owner.input.password).expect(401);
    const blocked = await Promise.allSettled([
      workouts.create(owner.user.id, randomUUID(), { title: "Late write fixture" }),
      planning.templates.create(owner.user.id, { starterKey: "push-day" }),
      exercises.archive(owner.user.id, custom.id),
      planning.goals.create(owner.user.id, "UTC", goalInput),
    ]);
    expect(
      blocked.map((result) => (result.status === "rejected" ? result.reason.code : null)),
    ).toEqual(["UNAUTHORIZED", "UNAUTHORIZED", "UNAUTHORIZED", "UNAUTHORIZED"]);
    await purgeDeletedAccounts(database);
    expect(
      await database.collection("users").countDocuments({ _id: ownerId, state: "deleting" }),
    ).toBe(1);
    await purgeDeletedAccounts(database);
    expect(await database.collection("users").countDocuments({ _id: ownerId })).toBe(0);
    for (const collection of [
      "idempotencyReceipts",
      "workouts",
      "templates",
      "goals",
      "achievements",
      "exercises",
      "authSessions",
      "refreshTokens",
      "passwordResetTokens",
    ])
      expect(await database.collection(collection).countDocuments({ ownerId })).toBe(0);
    expect(await database.collection("exercises").countDocuments({ ownerId: null })).toBe(
      exerciseCatalog.length,
    );
    await profile(foreign.accessToken).expect(200);
  }, 45_000);
});
