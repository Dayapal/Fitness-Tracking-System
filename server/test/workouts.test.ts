import { randomBytes, randomUUID } from "node:crypto";
import {
  apiErrorResponseSchema,
  authResponseSchema,
  exerciseListResponseSchema,
  exerciseResponseSchema,
} from "@repmetrics/shared";
import type { ExerciseDto } from "@repmetrics/shared";
import {
  activeWorkoutResponseSchema,
  exercisePerformanceResponseSchema,
  workoutHistoryResponseSchema,
  workoutResponseSchema,
} from "@repmetrics/shared/workouts";
import type { Workout, WorkoutExerciseInput } from "@repmetrics/shared/workouts";
import type { Connection } from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDatabaseUri } from "../../tests/database.ts";
import { createApp } from "../src/app.ts";
import { createAuthService } from "../src/auth/service.ts";
import { openDatabase } from "../src/database.ts";
import { importExerciseCatalog } from "../src/exercises/seed.ts";
import { createExerciseService } from "../src/exercises/service.ts";
import { createWorkoutService } from "../src/workouts/service.ts";

const uri = createTestDatabaseUri("api");
const base = "/api/v1/workouts";
const exercisesPath = "/api/v1/exercises";
const origin = "http://127.0.0.1:5178";
const data = (body: unknown) => workoutResponseSchema.parse(body).data;
const code = (body: unknown) => apiErrorResponseSchema.parse(body).error.code;
const entry = (
  exerciseId: string,
  sets: Omit<WorkoutExerciseInput["sets"][number], "setId">[],
): WorkoutExerciseInput => ({
  entryId: randomUUID(),
  exerciseId,
  sets: sets.map((set) => ({ ...set, setId: randomUUID() })),
});

describe.skipIf(!uri)("workout engine with real MongoDB", () => {
  const integrationTimeout = 30_000;
  let database: Connection | null;
  let api: ReturnType<typeof request>;
  let bench: string;
  let plank: string;
  let assisted: string;
  let bodyweight: string;

  beforeAll(async () => {
    database = await openDatabase(uri);
    if (!database) throw new Error("Missing integration database.");
    const auth = await createAuthService(database, randomBytes(32));
    const exercises = await createExerciseService(database);
    const workouts = await createWorkoutService(database);
    await importExerciseCatalog(database);
    api = request(
      createApp({
        checkReadiness: async () => true,
        logger: { info: vi.fn(), error: vi.fn() },
        authentication: { origin, service: auth },
        exercises,
        workouts,
      }),
    );
    const { accessToken } = await register();
    const catalog: ExerciseDto[] = [];
    let cursor: string | undefined;
    do {
      const page = exerciseListResponseSchema.parse(
        (
          await api
            .get(exercisesPath)
            .query({ limit: 100, ...(cursor ? { cursor } : {}) })
            .auth(accessToken, { type: "bearer" })
            .expect(200)
        ).body,
      );
      catalog.push(...page.data);
      cursor = page.meta.nextCursor ?? undefined;
    } while (cursor);
    function find(name: string) {
      const exercise = catalog.find((item) => item.name === name);
      if (!exercise) throw new Error(`Missing development fixture: ${name}`);
      return exercise.id;
    }
    bench = find("Barbell Bench Press");
    plank = find("Forearm Plank");
    assisted = find("Assisted Pull-up");
    bodyweight = find("Push-up");
  }, integrationTimeout);

  afterAll(async () => {
    if (!database) return;
    try {
      await database.dropDatabase();
    } finally {
      await database.close();
    }
  });

  async function register() {
    const response = await api
      .post("/api/v1/auth/register")
      .set("Origin", origin)
      .send({
        email: `${randomUUID()}@example.test`,
        displayName: "Workout Test",
        password: randomBytes(24).toString("base64url"),
      })
      .expect(201);
    return authResponseSchema.parse(response.body).data;
  }

  function create(token: string, key = randomUUID(), title?: string) {
    return api
      .post(base)
      .auth(token, { type: "bearer" })
      .set("Idempotency-Key", key)
      .send(title ? { title } : {});
  }
  function update(token: string, workout: Workout, changes: object) {
    return api
      .patch(`${base}/${workout.id}`)
      .auth(token, { type: "bearer" })
      .send({ revision: workout.revision, ...changes });
  }
  function finish(token: string, workout: Workout, key = randomUUID()) {
    return api
      .post(`${base}/${workout.id}/complete`)
      .auth(token, { type: "bearer" })
      .set("Idempotency-Key", key)
      .send({ revision: workout.revision });
  }
  function duplicate(token: string, workout: Workout, key = randomUUID()) {
    return api
      .post(`${base}/${workout.id}/duplicate`)
      .auth(token, { type: "bearer" })
      .set("Idempotency-Key", key);
  }
  function remove(token: string, workout: Workout) {
    return api
      .delete(`${base}/${workout.id}`)
      .auth(token, { type: "bearer" })
      .set("If-Match", `"${workout.revision}"`);
  }
  function get(token: string, id: string) {
    return api.get(`${base}/${id}`).auth(token, { type: "bearer" });
  }
  function performance(token: string, id: string) {
    return api.get(`${exercisesPath}/${id}/performance`).auth(token, { type: "bearer" });
  }

  it(
    "allows a single concurrent draft, replays lifecycle requests and scopes every workout operation",
    async () => {
      const [owner, other] = await Promise.all([register(), register()]);
      const token = owner.accessToken;
      await api.get(base).expect(401);
      await api.post(base).auth(token, { type: "bearer" }).send({}).expect(400);
      const keys = [randomUUID(), randomUUID()];
      const attempts = await Promise.all(keys.map((key) => create(token, key)));
      expect(attempts.map(({ status }) => status).sort()).toEqual([201, 409]);
      const selected = attempts[0]?.status === 201 ? 0 : 1;
      const key = keys[selected]!;
      const draft = data(attempts[selected]?.body);
      expect(code(attempts[1 - selected]?.body)).toBe("ACTIVE_DRAFT_EXISTS");
      expect(data((await create(token, key).expect(201)).body)).toEqual(draft);
      expect(code((await create(token, key, "Different").expect(409)).body)).toBe(
        "IDEMPOTENCY_KEY_CONFLICT",
      );
      expect(
        activeWorkoutResponseSchema.parse((await get(token, "active").expect(200)).body).data,
      ).toEqual(draft);
      expect(
        activeWorkoutResponseSchema.parse((await get(other.accessToken, "active").expect(200)).body)
          .data,
      ).toBeNull();
      await get(other.accessToken, draft.id).expect(404);
      await update(other.accessToken, draft, { title: "Other account" }).expect(404);
      await finish(other.accessToken, draft).expect(404);
      await duplicate(other.accessToken, draft).expect(404);
      await remove(other.accessToken, draft).expect(404);

      const [first, second] = await Promise.all([
        update(token, draft, { notes: "First save" }),
        update(token, draft, { notes: "Second save" }),
      ]);
      expect([first.status, second.status].sort()).toEqual([200, 409]);
      const saved = data((await get(token, draft.id).expect(200)).body);
      expect(saved.revision).toBe(draft.revision + 1);
      expect(code((await create(token, key).expect(409)).body)).toBe("IDEMPOTENCY_RESULT_CHANGED");
      expect(code((await remove(token, draft).expect(409)).body)).toBe("WORKOUT_CONFLICT");
      await remove(token, saved).expect(204);
      await get(token, draft.id).expect(404);
    },
    integrationTimeout,
  );

  it(
    "validates all measurement modes, captures exact measurements and filters completed performance",
    async () => {
      const user = await register();
      const token = user.accessToken;
      const draft = data((await create(token).expect(201)).body);
      expect(code((await finish(token, draft).expect(422)).body)).toBe("NO_COMPLETED_SETS");
      const invalid = [
        entry(bench, [{ completed: true, reps: 5 }]),
        entry(plank, [{ completed: true, seconds: 60, reps: 3 }]),
        entry(assisted, [{ completed: true, reps: 5 }]),
        entry(bodyweight, [{ completed: false, loadGrams: 10 }]),
      ];
      for (const bad of invalid) {
        expect(code((await update(token, draft, { exercises: [bad] }).expect(422)).body)).toBe(
          "INVALID_WORKOUT_SET",
        );
      }
      await update(token, draft, {
        exercises: [{ ...invalid[0], snapshot: { name: "Injected" } }],
      }).expect(422);
      expect(data((await get(token, draft.id).expect(200)).body)).toEqual(draft);
      const planned = [
        entry(bench, [
          { completed: true, reps: 5, loadGrams: 62500, restSeconds: 90, rpe: 8.5 },
          { completed: false, reps: 6 },
        ]),
        entry(plank, [{ completed: true, seconds: 60 }]),
        entry(assisted, [{ completed: true, reps: 7, assistanceGrams: 0 }]),
        entry(bodyweight, [{ completed: true, reps: 12 }]),
      ];
      const saved = data(
        (
          await update(token, draft, {
            exercises: planned,
            title: "Upper day",
            notes: "Development test notes",
          }).expect(200)
        ).body,
      );
      expect(
        exercisePerformanceResponseSchema.parse((await performance(token, bench).expect(200)).body)
          .data,
      ).toEqual([]);
      const key = randomUUID();
      const completed = data((await finish(token, saved, key).expect(200)).body);
      expect(data((await finish(token, saved, key).expect(200)).body)).toEqual(completed);
      expect(completed).toMatchObject({
        status: "completed",
        durationSeconds: expect.any(Number),
        notes: saved.notes,
      });
      const previous = exercisePerformanceResponseSchema.parse(
        (await performance(token, bench).expect(200)).body,
      ).data;
      expect(previous).toEqual([
        {
          workoutId: completed.id,
          title: completed.title,
          completedAt: completed.completedAt,
          exercises: [{ ...completed.exercises[0], sets: [planned[0]?.sets[0]] }],
        },
      ]);
      expect(
        workoutHistoryResponseSchema.parse(
          (await api.get(base).auth(token, { type: "bearer" }).expect(200)).body,
        ).data,
      ).toEqual([expect.objectContaining({ id: completed.id, exerciseCount: 4 })]);
      await update(token, completed, { exercises: [] }).expect(422);

      const duplicateKey = randomUUID();
      const copy = data((await duplicate(token, completed, duplicateKey).expect(201)).body);
      expect(data((await duplicate(token, completed, duplicateKey).expect(201)).body)).toEqual(
        copy,
      );
      expect(copy).toMatchObject({
        status: "draft",
        completedAt: null,
        durationSeconds: null,
        notes: "",
        title: completed.title,
      });
      expect(copy.exercises[0]?.entryId).not.toBe(completed.exercises[0]?.entryId);
      expect(copy.exercises[0]?.sets[0]?.setId).not.toBe(completed.exercises[0]?.sets[0]?.setId);
      expect(copy.exercises[0]?.sets[0]).toMatchObject({
        completed: false,
        reps: 5,
        loadGrams: 62500,
        restSeconds: 90,
      });
      expect(copy.exercises[0]?.sets[0]).not.toHaveProperty("rpe");
      await remove(token, copy).expect(204);
      const edited = data(
        (await update(token, completed, { notes: "", title: "Upper day revised" }).expect(200))
          .body,
      );
      expect(code((await finish(token, saved, key).expect(409)).body)).toBe(
        "IDEMPOTENCY_RESULT_CHANGED",
      );
      await remove(token, edited).expect(204);
      expect(
        exercisePerformanceResponseSchema.parse((await performance(token, bench).expect(200)).body)
          .data,
      ).toEqual([]);
      expect(
        await database?.collection("users").findOne({ emailNormalized: user.user.email }),
      ).toMatchObject({ evidenceRevision: 3 });
    },
    integrationTimeout,
  );

  it(
    "protects private exercise snapshots and rejects unavailable exercises in new workouts",
    async () => {
      const [owner, other] = await Promise.all([register(), register()]);
      const token = owner.accessToken;
      const custom = exerciseResponseSchema.parse(
        (
          await api
            .post(exercisesPath)
            .auth(token, { type: "bearer" })
            .send({
              name: "Test Pause Push-up",
              primaryMuscle: "chest",
              secondaryMuscles: ["triceps"],
              equipment: ["none"],
              category: "compound",
              difficulty: "intermediate",
              measurementType: "bodyweight",
              instructions: ["Pause before pressing up."],
            })
            .expect(201)
        ).body,
      ).data;
      const privatePath = `${exercisesPath}/${custom.id}`;
      const outsider = data((await create(other.accessToken).expect(201)).body);
      await update(other.accessToken, outsider, { exercises: [entry(custom.id, [])] }).expect(422);
      await performance(other.accessToken, custom.id).expect(404);
      const draft = data((await create(token).expect(201)).body);
      const saved = data(
        (
          await update(token, draft, {
            exercises: [entry(custom.id, [{ completed: true, reps: 8 }])],
          }).expect(200)
        ).body,
      );
      await api
        .patch(privatePath)
        .auth(token, { type: "bearer" })
        .send({ measurementType: "weighted" })
        .expect(409);
      await api
        .patch(privatePath)
        .auth(token, { type: "bearer" })
        .send({ name: "Renamed Test Push-up" })
        .expect(200);
      await api.delete(privatePath).auth(token, { type: "bearer" }).expect(204);
      const completed = data((await finish(token, saved).expect(200)).body);
      expect(completed.exercises[0]?.snapshot.name).toBe("Test Pause Push-up");
      await update(token, completed, {
        exercises: saved.exercises.map(({ entryId, exerciseId, sets }) => ({
          entryId,
          exerciseId,
          sets,
        })),
      }).expect(200);
      await performance(token, custom.id).expect(200);
      expect(code((await duplicate(token, completed).expect(422)).body)).toBe(
        "EXERCISE_UNAVAILABLE",
      );
    },
    integrationTimeout,
  );

  it(
    "uses timezone calendar boundaries and stable pagination over completed history",
    async () => {
      const { accessToken: token } = await register();
      async function record(title: string, start: string, end: string) {
        const draft = data((await create(token, randomUUID(), title).expect(201)).body);
        const saved = data(
          (
            await update(token, draft, {
              exercises: [entry(plank, [{ completed: true, seconds: 30 }])],
            }).expect(200)
          ).body,
        );
        const finished = data((await finish(token, saved).expect(200)).body);
        return data(
          (await update(token, finished, { startedAt: start, completedAt: end }).expect(200)).body,
        );
      }
      const before = await record("DST preceding", "2025-03-09T04:00:00Z", "2025-03-09T04:59:59Z");
      const lower = await record("DST first", "2025-03-09T04:30:00Z", "2025-03-09T05:00:00Z");
      const upper = await record("DST last", "2025-03-10T03:00:00Z", "2025-03-10T03:59:59Z");
      const after = await record("DST next", "2025-03-10T03:00:00Z", "2025-03-10T04:00:00Z");
      await create(token, randomUUID(), "DST draft").expect(201);
      const query = {
        from: "2025-03-09",
        to: "2025-03-10",
        timezone: "America/New_York",
        sort: "oldest",
        q: "dSt",
        exerciseId: plank,
        limit: 1,
      };
      const history = (filters: object) =>
        api.get(base).auth(token, { type: "bearer" }).query(filters);
      const first = workoutHistoryResponseSchema.parse((await history(query).expect(200)).body);
      expect(first.data.map(({ id }) => id)).toEqual([lower.id]);
      expect(first.meta).toMatchObject({ hasMore: true, nextCursor: expect.any(String) });
      const last = workoutHistoryResponseSchema.parse(
        (await history({ ...query, cursor: first.meta.nextCursor }).expect(200)).body,
      );
      expect(last.data.map(({ id }) => id)).toEqual([upper.id]);
      expect(last.meta).toMatchObject({ hasMore: false, nextCursor: null });
      await history({ ...query, cursor: first.meta.nextCursor, sort: "newest" }).expect(400);
      await history({ from: query.from, to: query.from }).expect(422);
      expect(
        workoutHistoryResponseSchema
          .parse((await history({}).expect(200)).body)
          .data.map(({ id }) => id),
      ).toEqual([after.id, upper.id, lower.id, before.id]);
    },
    integrationTimeout,
  );
});
