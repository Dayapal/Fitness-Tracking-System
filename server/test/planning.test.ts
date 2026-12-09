import { randomBytes, randomUUID } from "node:crypto";
import {
  apiErrorResponseSchema,
  authResponseSchema,
  exerciseResponseSchema,
} from "@repmetrics/shared";
import {
  achievementsResponseSchema,
  goalResponseSchema,
  goalsResponseSchema,
  startersResponseSchema,
  templateResponseSchema,
  templatesResponseSchema,
} from "@repmetrics/shared/planning";
import { workoutResponseSchema } from "@repmetrics/shared/workouts";
import { Types } from "mongoose";
import type { Connection } from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDatabaseUri } from "../../tests/database.ts";
import { createApp } from "../src/app.ts";
import { createAuthService } from "../src/auth/service.ts";
import { openDatabase } from "../src/database.ts";
import { importExerciseCatalog } from "../src/exercises/seed.ts";
import { createExerciseService } from "../src/exercises/service.ts";
import { createPlanningService } from "../src/planning/service.ts";
import { validateGoalWindow } from "../src/planning/progress.ts";
import { createWorkoutService } from "../src/workouts/service.ts";

const uri = createTestDatabaseUri("api");
const origin = "http://127.0.0.1:5178";
const testTimeout = 45_000;
const name = "Development test goal";
const errorCode = (body: unknown) => apiErrorResponseSchema.parse(body).error.code;
const weekly = {
  name,
  type: "weeklyWorkouts" as const,
  target: 3,
  windowStart: "2025-03-03",
  windowEndExclusive: "2025-03-10",
};
const monthly = {
  name,
  type: "monthlyVolume" as const,
  target: 1_350_000,
  windowStart: "2025-03-01",
  windowEndExclusive: "2025-04-01",
};

it("accepts a complete Monday week and a leap February, and rejects incomplete periods and impossible consistency targets", () => {
  expect(() => validateGoalWindow(weekly)).not.toThrow();
  expect(() =>
    validateGoalWindow({ ...monthly, windowStart: "2024-02-01", windowEndExclusive: "2024-03-01" }),
  ).not.toThrow();
  expect(() => validateGoalWindow({ ...weekly, windowStart: "2025-03-04" })).toThrow(/Monday/);
  expect(() => validateGoalWindow({ ...monthly, windowEndExclusive: "2025-03-31" })).toThrow(
    /calendar month/,
  );
  expect(() => validateGoalWindow({ ...weekly, type: "consistencyDays", target: 8 })).toThrow(
    /number of days/,
  );
});

describe.skipIf(!uri)("planning with real MongoDB", () => {
  let database: Connection | null;
  let api: ReturnType<typeof request>;

  beforeAll(async () => {
    database = await openDatabase(uri);
    if (!database) throw new Error("Missing integration database.");
    const auth = await createAuthService(database, randomBytes(32));
    const exercises = await createExerciseService(database);
    const workouts = await createWorkoutService(database);
    const planning = await createPlanningService(
      database,
      workouts,
      () => new Date("2025-03-16T20:00:00Z"),
    );
    await importExerciseCatalog(database);
    api = request(
      createApp({
        checkReadiness: async () => true,
        logger: { info: vi.fn(), error: vi.fn() },
        authentication: { origin, service: auth },
        exercises,
        workouts,
        planning,
      }),
    );
  }, testTimeout);

  afterAll(async () => {
    if (!database) return;
    try {
      await database.dropDatabase();
    } finally {
      await database.close();
    }
  }, testTimeout);

  async function register() {
    const result = await api
      .post("/api/v1/auth/register")
      .set("Origin", origin)
      .send({
        email: `${randomUUID()}@example.test`,
        password: randomBytes(24).toString("base64url"),
        displayName: "Planning fixtures",
      })
      .expect(201);
    return authResponseSchema.parse(result.body).data;
  }

  it(
    "fills filtered goal pages past a scan batch without losing tied creation times",
    async () => {
      const account = await register();
      if (!database) throw new Error("Missing integration database.");
      const ownerId = new Types.ObjectId(account.user.id);
      const older = new Date("2025-03-10T06:00:00Z");
      const newer = new Date("2025-03-11T06:00:00Z");
      const matching = Array.from({ length: 3 }, () => ({
        ...weekly,
        _id: new Types.ObjectId(),
        ownerId,
        timezone: "UTC",
        createdAt: older,
        archivedAt: null,
        windowStart: "2025-03-10",
        windowEndExclusive: "2025-03-17",
      }));
      await database.collection("goals").insertMany([
        ...matching,
        ...Array.from({ length: 30 }, () => ({
          ...weekly,
          _id: new Types.ObjectId(),
          ownerId,
          timezone: "UTC",
          createdAt: newer,
          archivedAt: null,
        })),
      ]);
      const list = async (cursor?: string) =>
        goalsResponseSchema.parse(
          (
            await api
              .get("/api/v1/goals")
              .auth(account.accessToken, { type: "bearer" })
              .query({ status: "active", limit: 2, ...(cursor ? { cursor } : {}) })
              .expect(200)
          ).body,
        );
      const first = await list();
      expect(first.data).toHaveLength(2);
      expect(first.meta.nextCursor).toBeTruthy();
      const second = await list(first.meta.nextCursor ?? undefined);
      expect(second.meta.hasMore).toBe(false);
      expect([...first.data, ...second.data].map(({ id }) => id)).toEqual(
        matching.map(({ _id }) => _id.toHexString()).reverse(),
      );
    },
    testTimeout,
  );

  it(
    "copies curated starters, enforces ownership and revisions, and starts a single ordered draft across request retries",
    async () => {
      const [owner, other] = await Promise.all([register(), register()]);
      const token = owner.accessToken;
      await api.get("/api/v1/templates").expect(401);
      const starters = startersResponseSchema.parse(
        (await api.get("/api/v1/templates/starters").auth(token, { type: "bearer" }).expect(200))
          .body,
      ).data;
      expect(starters).toHaveLength(7);
      expect(starters.every(({ available }) => available)).toBe(true);
      const saved = templateResponseSchema.parse(
        (
          await api
            .post("/api/v1/templates")
            .auth(token, { type: "bearer" })
            .send({ starterKey: "full-body" })
            .expect(201)
        ).body,
      ).data;
      const path = `/api/v1/templates/${saved.id}`;
      const ordered = [...saved.exercises]
        .reverse()
        .map(({ exerciseId, sets }) => ({ exerciseId, sets }));
      const edited = templateResponseSchema.parse(
        (
          await api
            .patch(path)
            .auth(token, { type: "bearer" })
            .send({
              revision: saved.revision,
              folder: "Training [A]",
              name: "Full body [A]",
              notes: "Development workout notes",
              exercises: ordered,
            })
            .expect(200)
        ).body,
      ).data;
      expect(edited.exercises.map(({ exerciseId }) => exerciseId)).toEqual(
        ordered.map(({ exerciseId }) => exerciseId),
      );
      expect(edited.revision).toBe(saved.revision + 1);
      await api
        .patch(path)
        .auth(token, { type: "bearer" })
        .send({ revision: saved.revision, name: "Stale" })
        .expect(409);
      await api.get(path).auth(other.accessToken, { type: "bearer" }).expect(404);
      await api
        .patch(path)
        .auth(other.accessToken, { type: "bearer" })
        .send({ revision: edited.revision, name: "Foreign" })
        .expect(404);
      await api
        .delete(path)
        .auth(other.accessToken, { type: "bearer" })
        .set("If-Match", `"${edited.revision}"`)
        .expect(404);
      const list = templatesResponseSchema.parse(
        (
          await api
            .get("/api/v1/templates")
            .auth(token, { type: "bearer" })
            .query({ q: "[A]", folder: "training [a]" })
            .expect(200)
        ).body,
      ).data;
      expect(list.map(({ id }) => id)).toEqual([saved.id]);
      const open = (key: string, bearer = token) =>
        api.post(`${path}/start`).auth(bearer, { type: "bearer" }).set("Idempotency-Key", key);
      await open(randomUUID(), other.accessToken).expect(404);
      const key = randomUUID();
      const [first, repeated] = await Promise.all([open(key).expect(201), open(key).expect(201)]);
      const draft = workoutResponseSchema.parse(first.body).data;
      expect(workoutResponseSchema.parse(repeated.body).data).toEqual(draft);
      expect(draft).toMatchObject({ status: "draft", title: edited.name, notes: edited.notes });
      expect(draft.exercises.map(({ exerciseId }) => exerciseId)).toEqual(
        ordered.map(({ exerciseId }) => exerciseId),
      );
      expect(draft.exercises.flatMap(({ sets }) => sets).every(({ completed }) => !completed)).toBe(
        true,
      );
      expect(errorCode((await open(randomUUID()).expect(409)).body)).toBe("ACTIVE_DRAFT_EXISTS");
      expect(
        errorCode(
          (
            await api
              .post("/api/v1/workouts")
              .auth(token, { type: "bearer" })
              .set("Idempotency-Key", key)
              .send({})
              .expect(409)
          ).body,
        ),
      ).toBe("IDEMPOTENCY_KEY_CONFLICT");
      await api.delete(path).auth(token, { type: "bearer" }).set("If-Match", '"0"').expect(409);
      await api
        .delete(path)
        .auth(token, { type: "bearer" })
        .set("If-Match", `"${edited.revision}"`)
        .expect(204);
      await api.get(`/api/v1/workouts/${draft.id}`).auth(token, { type: "bearer" }).expect(200);
    },
    testTimeout,
  );

  it(
    "keeps archived exercise references visible and rejects incompatible, missing, and foreign exercises",
    async () => {
      const [owner, other] = await Promise.all([register(), register()]);
      const token = owner.accessToken;
      const exercise = exerciseResponseSchema.parse(
        (
          await api
            .post("/api/v1/exercises")
            .auth(token, { type: "bearer" })
            .send({
              name: "Development timed hold",
              primaryMuscle: "core",
              secondaryMuscles: [],
              equipment: ["none"],
              category: "stability",
              difficulty: "beginner",
              measurementType: "timed",
              instructions: ["Hold a stable position."],
            })
            .expect(201)
        ).body,
      ).data;
      const create = (bearer: string, sets: unknown[]) =>
        api
          .post("/api/v1/templates")
          .auth(bearer, { type: "bearer" })
          .send({ name: "Timed routine", exercises: [{ exerciseId: exercise.id, sets }] });
      expect(errorCode((await create(token, [{ reps: 5 }]).expect(422)).body)).toBe(
        "INVALID_TEMPLATE_SET",
      );
      await create(other.accessToken, [{ seconds: 30 }]).expect(422);
      await api
        .post("/api/v1/goals")
        .auth(token, { type: "bearer" })
        .send({ ...weekly, type: "exerciseReps", exerciseId: exercise.id })
        .expect(422);
      const saved = templateResponseSchema.parse(
        (await create(token, [{ seconds: 30 }]).expect(201)).body,
      ).data;
      await api
        .delete(`/api/v1/exercises/${exercise.id}`)
        .auth(token, { type: "bearer" })
        .expect(204);
      const path = `/api/v1/templates/${saved.id}`;
      const updated = templateResponseSchema.parse(
        (
          await api
            .patch(path)
            .auth(token, { type: "bearer" })
            .send({ revision: saved.revision, name: "Archived hold routine" })
            .expect(200)
        ).body,
      ).data;
      expect(updated.exercises[0]).toMatchObject({
        exerciseId: exercise.id,
        available: false,
        name: exercise.name,
      });
      expect(
        errorCode(
          (
            await api
              .post(`${path}/start`)
              .auth(token, { type: "bearer" })
              .set("Idempotency-Key", randomUUID())
              .expect(422)
          ).body,
        ),
      ).toBe("EXERCISE_UNAVAILABLE");
      await create(token, [{ seconds: 25 }]).expect(422);
    },
    testTimeout,
  );

  it(
    "calculates captured-zone goal windows and rebuilds unique awards when workout and goal evidence changes",
    async () => {
      const [owner, other] = await Promise.all([register(), register()]);
      const db = database;
      if (!db) throw new Error("Missing fixture database.");
      const token = owner.accessToken;
      const auth = { type: "bearer" } as const;
      await api
        .patch("/api/v1/users/me")
        .auth(token, auth)
        .send({ preferences: { timezone: "America/New_York" } })
        .expect(200);
      const bench = await db.collection("exercises").findOne({ catalogKey: "barbell-bench-press" });
      if (!bench) throw new Error("Missing exercise fixture.");
      const benchId = bench._id.toHexString();
      const stamps = [
        "2025-03-08T20:00:00Z",
        "2025-03-09T04:30:00Z",
        "2025-03-10T03:30:00Z",
        "2025-03-10T04:00:00Z",
      ];
      const workloads = [
        [50_000, 10],
        [50_000, 10],
        [60_000, 5],
        [70_000, 1],
      ] as const;
      const workouts = workloads.map(([loadGrams, reps], index) => {
        const completedAt = new Date(stamps[index] ?? "");
        return {
          _id: new Types.ObjectId(),
          ownerId: new Types.ObjectId(owner.user.id),
          status: "completed",
          title: "Development evidence",
          titleSearch: "development evidence",
          notes: "",
          revision: 1,
          startedAt: new Date(completedAt.getTime() - 120_000),
          completedAt,
          durationSeconds: 120,
          exercises: [
            {
              entryId: randomUUID(),
              exerciseId: bench._id,
              snapshot: {
                name: "Barbell Bench Press",
                measurementType: "weighted",
                primaryMuscle: "chest",
                secondaryMuscles: ["triceps"],
              },
              sets: [
                { setId: randomUUID(), completed: true, loadGrams, reps },
                { setId: randomUUID(), completed: false, loadGrams: 100_000, reps: 10 },
              ],
            },
          ],
        };
      });
      await db.collection("workouts").insertMany(workouts);
      const create = async (data: object) =>
        goalResponseSchema.parse(
          (await api.post("/api/v1/goals").auth(token, auth).send(data).expect(201)).body,
        ).data;
      const frequency = await create(weekly);
      expect(frequency).toMatchObject({
        status: "achieved",
        observedValue: 3,
        achievedAt: "2025-03-10T03:30:00.000Z",
        timezone: "America/New_York",
      });
      const volume = await create(monthly);
      expect(volume).toMatchObject({
        status: "achieved",
        observedValue: 1_370_000,
        progressPercent: 100,
      });
      const consistency = await create({
        ...weekly,
        name: "Two training days",
        type: "consistencyDays",
        target: 2,
        windowStart: "2025-03-08",
      });
      expect(consistency).toMatchObject({ observedValue: 2, status: "achieved" });
      const strength = await create({
        ...weekly,
        name: "70 kg estimated max",
        type: "exerciseStrength",
        target: 70_000,
        exerciseId: benchId,
        windowEndExclusive: "2025-03-11",
      });
      expect(strength).toMatchObject({
        observedValue: 70_000,
        achievedAt: "2025-03-10T03:30:00.000Z",
        exerciseName: "Barbell Bench Press",
      });
      const reps = await create({
        ...weekly,
        type: "exerciseReps",
        target: 12,
        exerciseId: benchId,
      });
      expect(reps).toMatchObject({ observedValue: 10, status: "expired" });
      const load = await create({
        ...weekly,
        type: "exerciseWeight",
        target: 60_000,
        exerciseId: benchId,
      });
      expect(load).toMatchObject({ observedValue: 60_000, status: "achieved" });
      const foreignGoal = `/api/v1/goals/${frequency.id}`;
      await api.get(foreignGoal).auth(other.accessToken, auth).expect(404);
      await api
        .patch(foreignGoal)
        .auth(other.accessToken, auth)
        .send({ archive: true })
        .expect(404);
      await api.delete(foreignGoal).auth(other.accessToken, auth).expect(404);
      await api
        .patch("/api/v1/users/me")
        .auth(token, auth)
        .send({ preferences: { timezone: "UTC" } })
        .expect(200);
      const showGoal = async (id: string) =>
        goalResponseSchema.parse(
          (await api.get(`/api/v1/goals/${id}`).auth(token, auth).expect(200)).body,
        ).data;
      expect((await showGoal(frequency.id)).timezone).toBe("America/New_York");

      async function awards(query: object = {}, bearer = token) {
        return achievementsResponseSchema.parse(
          (await api.get("/api/v1/achievements").auth(bearer, auth).query(query).expect(200)).body,
        );
      }
      const [first, concurrent] = await Promise.all([awards(), awards()]);
      expect(concurrent).toEqual(first);
      expect(first.data.filter(({ kind }) => kind === "personalRecord")).toHaveLength(3);
      expect(first.data.find(({ kind }) => kind === "consistency")).toMatchObject({
        evidence: { streakDays: 3, workoutId: workouts[2]?._id.toHexString() },
      });
      expect(
        first.data.find(({ evidence }) => evidence.goalId === strength.id)?.evidence.setId,
      ).toBe(workouts[2]?.exercises[0]?.sets[0]?.setId);
      expect(
        await db
          .collection("achievements")
          .countDocuments({ ownerId: new Types.ObjectId(owner.user.id) }),
      ).toBe(first.data.length);
      expect((await awards({}, other.accessToken)).data).toEqual([]);
      const page = await awards({ limit: 2 });
      expect(page.meta.hasMore).toBe(true);
      expect((await awards({ limit: 2, cursor: page.meta.nextCursor })).data[0]?.id).toBe(
        first.data[2]?.id,
      );
      await api
        .get("/api/v1/achievements")
        .auth(other.accessToken, auth)
        .query({ cursor: page.meta.nextCursor })
        .expect(400);
      const archived = goalResponseSchema.parse(
        (
          await api
            .patch(`/api/v1/goals/${volume.id}`)
            .auth(token, auth)
            .send({ archive: true })
            .expect(200)
        ).body,
      ).data;
      expect(archived).toMatchObject({
        status: "archived",
        achievedAt: "2025-03-10T04:00:00.000Z",
      });
      expect(
        (await awards({ kind: "goal" })).data.some(({ evidence }) => evidence.goalId === volume.id),
      ).toBe(true);

      const third = workouts[2];
      const fourth = workouts[3];
      if (!third || !fourth) throw new Error("Missing workout evidence.");
      const updated = workoutResponseSchema.parse(
        (
          await api
            .patch(`/api/v1/workouts/${third._id}`)
            .auth(token, auth)
            .send({
              revision: 1,
              exercises: third.exercises.map(({ entryId, exerciseId, sets }) => ({
                entryId,
                exerciseId: exerciseId.toHexString(),
                sets: sets.slice(0, 1).map((set) => ({ ...set, loadGrams: 45_000 })),
              })),
            })
            .expect(200)
        ).body,
      ).data;
      expect((await showGoal(strength.id)).achievedAt).toBe("2025-03-10T04:00:00.000Z");
      expect(
        (await awards({ kind: "goal" })).data.some(({ evidence }) => evidence.goalId === volume.id),
      ).toBe(false);
      await api
        .delete(`/api/v1/workouts/${third._id}`)
        .auth(token, auth)
        .set("If-Match", `"${updated.revision}"`)
        .expect(204);
      expect((await awards({ kind: "consistency" })).data[0]?.evidence.workoutId).toBe(
        fourth._id.toHexString(),
      );
      await api
        .delete(`/api/v1/workouts/${fourth._id}`)
        .auth(token, auth)
        .set("If-Match", '"1"')
        .expect(204);
      expect((await awards({ kind: "consistency" })).data).toEqual([]);
      expect(await showGoal(frequency.id)).toMatchObject({ observedValue: 2, status: "expired" });
      expect(await showGoal(consistency.id)).toMatchObject({ observedValue: 1, status: "expired" });
      const expired = goalsResponseSchema.parse(
        (await api.get("/api/v1/goals").auth(token, auth).query({ status: "expired" }).expect(200))
          .body,
      ).data;
      expect(expired.some(({ id }) => id === frequency.id)).toBe(true);
      const newGoal = await create({
        ...weekly,
        type: "exerciseWeight",
        exerciseId: benchId,
        target: 50_000,
      });
      expect(
        (await awards({ kind: "goal" })).data.some(
          ({ evidence }) => evidence.goalId === newGoal.id,
        ),
      ).toBe(true);
      await api.delete(`/api/v1/goals/${newGoal.id}`).auth(token, auth).expect(204);
      expect(
        (await awards({ kind: "goal" })).data.some(
          ({ evidence }) => evidence.goalId === newGoal.id,
        ),
      ).toBe(false);
    },
    testTimeout,
  );
});
