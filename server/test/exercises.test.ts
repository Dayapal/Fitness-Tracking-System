import { randomBytes, randomUUID } from "node:crypto";
import {
  apiErrorResponseSchema,
  authResponseSchema,
  equipmentOptions,
  exerciseCategories,
  exerciseDifficulties,
  exerciseInputSchema,
  exerciseListResponseSchema,
  exerciseMeasurements,
  exerciseResponseSchema,
  muscles,
} from "@repmetrics/shared";
import type { ExerciseInput } from "@repmetrics/shared";
import type { Connection } from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDatabaseUri } from "../../tests/database.ts";
import { createApp } from "../src/app.ts";
import { createAuthService } from "../src/auth/service.ts";
import { openDatabase } from "../src/database.ts";
import { exerciseCatalog } from "../src/exercises/catalog.ts";
import { normalizeExerciseName } from "../src/exercises/model.ts";
import { importExerciseCatalog } from "../src/exercises/seed.ts";
import { createExerciseService } from "../src/exercises/service.ts";

it("ships a unique, valid development catalog covering every supported group and measurement", () => {
  const entries = exerciseCatalog.map(({ catalogKey, ...input }) => ({
    key: catalogKey,
    ...exerciseInputSchema.parse(input),
  }));
  expect(entries.length).toBeGreaterThanOrEqual(120);
  expect(new Set(entries.map((entry) => entry.key)).size).toBe(entries.length);
  expect(new Set(entries.map((entry) => normalizeExerciseName(entry.name))).size).toBe(
    entries.length,
  );
  expect(new Set(entries.map((entry) => entry.primaryMuscle))).toEqual(new Set(muscles));
  expect(new Set(entries.flatMap((entry) => entry.equipment))).toEqual(new Set(equipmentOptions));
  expect(new Set(entries.map((entry) => entry.category))).toEqual(new Set(exerciseCategories));
  expect(new Set(entries.map((entry) => entry.difficulty))).toEqual(new Set(exerciseDifficulties));
  expect(new Set(entries.map((entry) => entry.measurementType))).toEqual(
    new Set(exerciseMeasurements),
  );
  for (const entry of entries) {
    expect(entry.library).toBeDefined();
    expect(entry.description).toBeDefined();
    expect(entry.breathing).toBeDefined();
    expect(entry.benefits?.length).toBeGreaterThan(0);
    expect(entry.commonMistakes?.length).toBeGreaterThan(0);
    expect(entry.safetyNotes?.length).toBeGreaterThan(0);
    expect(entry.modifications?.length).toBeGreaterThan(0);
    expect(entry.progressions?.length).toBeGreaterThan(0);
  }
  expect(entries.find((entry) => entry.name === "Barbell Romanian Deadlift")).toMatchObject({
    primaryMuscle: "hamstrings",
    equipment: ["barbell"],
    measurementType: "weighted",
  });
  expect(entries.find((entry) => entry.name === "Assisted Pull-up")).toMatchObject({
    measurementType: "assisted",
    primaryMuscle: "back",
  });
  expect(entries.find((entry) => entry.name === "Forearm Plank")).toMatchObject({
    measurementType: "timed",
    primaryMuscle: "core",
  });
});

const uri = createTestDatabaseUri("api");
const path = "/api/v1/exercises";
const origin = "http://127.0.0.1:5178";
const custom: ExerciseInput = {
  name: "Paused Push-up (short)",
  primaryMuscle: "chest",
  secondaryMuscles: ["triceps"],
  equipment: ["none"],
  category: "compound",
  difficulty: "intermediate",
  measurementType: "bodyweight",
  instructions: [
    "Start in a high plank.",
    "Pause at your comfortable bottom position before pressing up.",
  ],
};

describe.skipIf(!uri)("exercise library with real MongoDB", () => {
  let database: Connection | null;
  let first: string;
  let second: string;
  let api: ReturnType<typeof request>;

  beforeAll(async () => {
    database = await openDatabase(uri);
    if (!database) throw new Error("Missing integration database.");
    const auth = await createAuthService(database, randomBytes(32));
    const exercises = await createExerciseService(database);
    expect(await importExerciseCatalog(database)).toEqual({
      total: exerciseCatalog.length,
      inserted: exerciseCatalog.length,
    });
    api = request(
      createApp({
        checkReadiness: async () => true,
        logger: { info: vi.fn(), error: vi.fn() },
        authentication: { origin, service: auth },
        exercises,
      }),
    );
    const register = async () => {
      const response = await api
        .post("/api/v1/auth/register")
        .set("Origin", origin)
        .send({
          email: `${randomUUID()}@example.test`,
          displayName: "Catalog Test",
          password: randomBytes(24).toString("base64url"),
        })
        .expect(201);
      return authResponseSchema.parse(response.body).data.accessToken;
    };
    [first, second] = await Promise.all([register(), register()]);
  }, 20_000);

  afterAll(async () => {
    if (!database) return;
    try {
      await database.dropDatabase();
    } finally {
      await database.close();
    }
  });

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  it("requires a session and validates list, detail and write requests", async () => {
    await api.get(path).expect(401);
    await api.post(path).send(custom).expect(401);
    await api.get(path).set(bearer(first)).query({ limit: 101 }).expect(422);
    await api.get(path).set(bearer(first)).query({ measurementType: "unsupported" }).expect(422);
    await api.get(path).set(bearer(first)).query({ q: "bench\0press" }).expect(422);
    await api.get(`${path}/unknown`).set(bearer(first)).expect(422);
    await api.post(path).set(bearer(first)).type("form").send({ name: custom.name }).expect(415);
    await api
      .post(path)
      .set(bearer(first))
      .send({ ...custom, isCustom: false })
      .expect(422);
    await api
      .post(path)
      .set(bearer(first))
      .send({ ...custom, equipment: ["none", "rack"] })
      .expect(422);
  });

  it("searches literally, matches secondary muscles, and combines filters", async () => {
    const response = await api
      .get(path)
      .set(bearer(first))
      .query({
        q: "  BeNcH   PrEsS ",
        muscle: "triceps",
        equipment: "barbell",
        difficulty: "intermediate",
        measurementType: "weighted",
        category: "compound",
        scope: "catalog",
      })
      .expect(200);
    const list = exerciseListResponseSchema.parse(response.body);
    expect(list.data.map((entry) => entry.name)).toEqual([
      "Barbell Bench Press",
      "Close-Grip Bench Press",
      "Incline Barbell Bench Press",
    ]);
    expect(list.data[0]?.secondaryMuscles).toContain("triceps");
    expect(list.meta).toEqual({ limit: 25, hasMore: false, nextCursor: null });
    const empty = await api.get(path).set(bearer(first)).query({ q: "Bench [" }).expect(200);
    expect(exerciseListResponseSchema.parse(empty.body).data).toEqual([]);
  });

  it("paginates without duplicate IDs, binds cursors to the owner and filters, and reseeds without new IDs", async () => {
    const getPage = (cursor?: string) =>
      api
        .get(path)
        .set(bearer(first))
        .query({ limit: 10, scope: "catalog", ...(cursor ? { cursor } : {}) });
    const firstPage = exerciseListResponseSchema.parse((await getPage().expect(200)).body);
    const cursor = firstPage.meta.nextCursor;
    if (!cursor || !database) throw new Error("Expected a cursor and integration database.");
    await api
      .get(path)
      .set(bearer(second))
      .query({ limit: 10, scope: "catalog", cursor })
      .expect(400);
    await api
      .get(path)
      .set(bearer(first))
      .query({ limit: 10, scope: "catalog", muscle: "chest", cursor })
      .expect(400);
    const malformed = await getPage("unreadable-cursor").expect(400);
    expect(apiErrorResponseSchema.parse(malformed.body).error.code).toBe("INVALID_CURSOR");

    const seen = [...firstPage.data];
    let next: string | null = cursor;
    for (let page = 0; page < 20 && next; page++) {
      const response = exerciseListResponseSchema.parse((await getPage(next).expect(200)).body);
      seen.push(...response.data);
      next = response.meta.nextCursor;
    }
    expect(next).toBeNull();
    expect(seen).toHaveLength(exerciseCatalog.length);
    expect(new Set(seen.map((entry) => entry.id)).size).toBe(exerciseCatalog.length);
    const names = seen.map((entry) => normalizeExerciseName(entry.name));
    expect(names).toEqual([...names].sort());
    expect(await importExerciseCatalog(database)).toEqual({
      total: exerciseCatalog.length,
      inserted: 0,
    });
    expect(
      exerciseListResponseSchema
        .parse((await getPage().expect(200)).body)
        .data.map((entry) => entry.id),
    ).toEqual(firstPage.data.map((entry) => entry.id));
  });

  it("keeps custom writes private, preserves taxonomy invariants and archives without deleting", async () => {
    const add = (token: string, entry: ExerciseInput) =>
      api.post(path).set(bearer(token)).send(entry);
    const created = await add(first, custom).expect(201);
    const entry = exerciseResponseSchema.parse(created.body).data;
    const detail = `${path}/${entry.id}`;
    expect(created.headers.location).toBe(detail);
    expect(entry.isCustom).toBe(true);
    expect(entry.instructions).toEqual(custom.instructions);
    await add(first, { ...custom, name: "   PAUSED   PUSH-UP (SHORT)  " }).expect(409);
    await add(second, custom).expect(201);
    await api.get(detail).set(bearer(second)).expect(404);
    await api.patch(detail).set(bearer(second)).send({ name: "Other account edit" }).expect(404);
    await api.delete(detail).set(bearer(second)).expect(404);
    await api.patch(detail).set(bearer(first)).send({ primaryMuscle: "triceps" }).expect(422);

    const update = await api
      .patch(detail)
      .set(bearer(first))
      .send({ difficulty: "advanced" })
      .expect(200);
    expect(exerciseResponseSchema.parse(update.body).data).toEqual({
      ...entry,
      difficulty: "advanced",
    });
    const mine = await api
      .get(path)
      .set(bearer(first))
      .query({ q: "(short)", scope: "custom" })
      .expect(200);
    expect(exerciseListResponseSchema.parse(mine.body).data.map((exercise) => exercise.id)).toEqual(
      [entry.id],
    );

    await api.delete(detail).set(bearer(first)).expect(204);
    await api.get(detail).set(bearer(first)).expect(404);
    expect(
      await database
        ?.collection("exercises")
        .countDocuments({ name: custom.name, archivedAt: { $type: "date" } }),
    ).toBe(1);
    const recreated = exerciseResponseSchema.parse(
      (await add(first, custom).expect(201)).body,
    ).data;
    expect(recreated.id).not.toBe(entry.id);
  });

  it("leaves existing reference and private rows intact when running the release import", async () => {
    if (!database) throw new Error("Missing integration database.");
    const collection = database.collection("exercises");
    const read = () => collection.find({}).sort({ _id: 1 }).toArray();
    const before = await read();
    expect(before.some(({ ownerId }) => ownerId != null)).toBe(true);
    expect(await importExerciseCatalog(database, "reference")).toEqual({
      total: exerciseCatalog.length,
      inserted: 0,
    });
    expect(await read()).toEqual(before);
  });

  it("lets both accounts read the shared catalog and rejects edits or archives", async () => {
    const list = await api
      .get(path)
      .query({ limit: 1, scope: "catalog" })
      .set(bearer(first))
      .expect(200);
    const [entry] = exerciseListResponseSchema.parse(list.body).data;
    if (!entry) throw new Error("Missing seeded exercise.");
    const detail = `${path}/${entry.id}`;
    const visible = await api.get(detail).set(bearer(second)).expect(200);
    expect(exerciseResponseSchema.parse(visible.body).data).toEqual(entry);
    await api.patch(detail).set(bearer(first)).send({ name: "Shared name change" }).expect(403);
    await api.delete(detail).set(bearer(second)).expect(403);
  });
});
