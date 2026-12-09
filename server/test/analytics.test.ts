import { randomBytes, randomUUID } from "node:crypto";
import {
  apiErrorResponseSchema,
  authResponseSchema,
  exerciseResponseSchema,
} from "@repmetrics/shared";
import {
  analyticsActivityResponseSchema,
  analyticsMusclesResponseSchema,
  analyticsOverviewResponseSchema,
  analyticsStrengthResponseSchema,
  recordsResponseSchema,
} from "@repmetrics/shared/analytics";
import { workoutResponseSchema } from "@repmetrics/shared/workouts";
import type { ExerciseSnapshot, WorkoutSet } from "@repmetrics/shared/workouts";
import { Types } from "mongoose";
import type { Connection } from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDatabaseUri } from "../../tests/database.ts";
import { allocateVolume, estimateOneRepMax } from "../src/analytics/metrics.ts";
import { createAnalyticsService } from "../src/analytics/service.ts";
import { createApp } from "../src/app.ts";
import { createAuthService } from "../src/auth/service.ts";
import { openDatabase } from "../src/database.ts";
import { createExerciseService } from "../src/exercises/service.ts";
import { createWorkoutService } from "../src/workouts/service.ts";

const uri = createTestDatabaseUri("api");
const origin = "http://127.0.0.1:5178";
const base = "/api/v1";
const ny = "America/New_York";
const range = { from: "2025-03-08", to: "2025-03-12", timezone: ny };
const bench = new Types.ObjectId();
const benchSnapshot: ExerciseSnapshot = {
  name: "Fixture Bench Press",
  primaryMuscle: "chest",
  secondaryMuscles: ["shoulders", "triceps"],
  measurementType: "weighted",
};
const sessionA = new Types.ObjectId();
const sessionB = new Types.ObjectId();
const sessionC = new Types.ObjectId();
const syntheticNote = "Private synthetic fixture note";
const testTimeout = 45_000;

const weight = (loadGrams: number, reps: number, completed = true): WorkoutSet => ({
  setId: randomUUID(),
  completed,
  loadGrams,
  reps,
});
const exercise = (
  exerciseId: Types.ObjectId,
  snapshot: ExerciseSnapshot,
  ...sets: WorkoutSet[]
) => ({ entryId: randomUUID(), exerciseId, snapshot, sets });
const weighted = (...sets: WorkoutSet[]) => exercise(bench, benchSnapshot, ...sets);

it("applies one-rep and ten-rep Epley boundaries and allocates integer remainders deterministically", () => {
  expect(estimateOneRepMax(70_000, 1)).toBe(70_000);
  expect(estimateOneRepMax(60_000, 10)).toBe(80_000);
  expect(estimateOneRepMax(60_000, 11)).toBeNull();
  expect(
    allocateVolume(101, {
      ...benchSnapshot,
      primaryMuscle: "triceps",
      secondaryMuscles: ["triceps", "chest", "biceps", "chest"],
    }),
  ).toEqual([
    { muscle: "biceps", volume: 16 },
    { muscle: "chest", volume: 15 },
    { muscle: "triceps", volume: 70 },
  ]);
  expect(allocateVolume(101, { ...benchSnapshot, secondaryMuscles: [] })).toEqual([
    { muscle: "chest", volume: 101 },
  ]);
});

describe.skipIf(!uri)("analytics with real MongoDB", () => {
  let database: Connection | null;
  let api: ReturnType<typeof request>;
  let owner: string;
  let outsider: string;

  async function register() {
    const response = await api
      .post(`${base}/auth/register`)
      .set("Origin", origin)
      .send({
        email: `${randomUUID()}@example.test`,
        password: randomBytes(24).toString("base64url"),
        displayName: "Analytics Test",
      })
      .expect(201);
    return authResponseSchema.parse(response.body).data;
  }

  function workout(
    ownerId: string,
    id: Types.ObjectId,
    timestamp: string,
    durationSeconds: number,
    exercises: ReturnType<typeof exercise>[],
  ) {
    const completedAt = new Date(timestamp);
    return {
      _id: id,
      ownerId: new Types.ObjectId(ownerId),
      status: "completed",
      revision: 1,
      title: "Analytics development fixture",
      startedAt: new Date(completedAt.getTime() - durationSeconds * 1000),
      completedAt,
      durationSeconds,
      exercises,
      notes: syntheticNote,
    };
  }

  beforeAll(async () => {
    database = await openDatabase(uri);
    if (!database) throw new Error("Missing integration database.");
    const auth = await createAuthService(database, randomBytes(32));
    const exercises = await createExerciseService(database);
    const workouts = await createWorkoutService(database);
    const analytics = createAnalyticsService(database, () => new Date("2025-03-11T16:00:00Z"));
    api = request(
      createApp({
        checkReadiness: async () => true,
        logger: { info: vi.fn(), error: vi.fn() },
        authentication: { origin, service: auth },
        exercises,
        workouts,
        analytics,
      }),
    );
    const [user, foreign] = await Promise.all([register(), register()]);
    owner = user.accessToken;
    outsider = foreign.accessToken;
    await api
      .patch(`${base}/users/me`)
      .auth(owner, { type: "bearer" })
      .send({ preferences: { timezone: ny } })
      .expect(200);
    const fixture = (
      id: Types.ObjectId,
      stamp: string,
      duration: number,
      ...entries: ReturnType<typeof exercise>[]
    ) => workout(user.user.id, id, stamp, duration, entries);
    const otherMeasurement = (
      name: string,
      primaryMuscle: ExerciseSnapshot["primaryMuscle"],
      measurementType: ExerciseSnapshot["measurementType"],
      values: Omit<WorkoutSet, "setId" | "completed">,
    ) =>
      exercise(
        new Types.ObjectId(),
        { name, measurementType, primaryMuscle, secondaryMuscles: [] },
        {
          ...values,
          setId: randomUUID(),
          completed: true,
        },
      );
    await database.collection("workouts").insertMany([
      fixture(new Types.ObjectId(), "2025-03-01T14:00:00Z", 60, weighted(weight(40_000, 5))),
      fixture(new Types.ObjectId(), "2025-03-02T14:00:00Z", 60, weighted(weight(40_000, 5))),
      fixture(new Types.ObjectId(), "2025-03-06T14:00:00Z", 120, weighted(weight(50_000, 8))),
      fixture(
        sessionA,
        "2025-03-09T04:59:59Z",
        60,
        weighted(weight(50_000, 10), weight(60_000, 8), weight(100_000, 20, false)),
        weighted(weight(70_000, 5), weight(0, 12), weight(10_000, 1.5)),
        otherMeasurement("Fixture Push-up", "chest", "bodyweight", { reps: 12 }),
        otherMeasurement("Fixture Plank", "core", "timed", { seconds: 45 }),
        otherMeasurement("Fixture Assisted Pull-up", "back", "assisted", {
          reps: 7,
          assistanceGrams: 0,
        }),
      ),
      fixture(sessionB, "2025-03-10T03:59:59Z", 90, weighted(weight(70_000, 15))),
      fixture(sessionC, "2025-03-10T04:00:00Z", 120, weighted(weight(70_000, 1))),
      {
        ...fixture(new Types.ObjectId(), "2025-03-11T08:00:00Z", 60, weighted(weight(100_000, 5))),
        status: "draft",
        completedAt: null,
      },
      workout(foreign.user.id, new Types.ObjectId(), "2025-03-09T17:00:00Z", 60, [
        weighted(weight(200_000, 10)),
      ]),
    ]);
  }, testTimeout);

  afterAll(async () => {
    if (!database) return;
    try {
      await database.dropDatabase();
    } finally {
      await database.close();
    }
  }, testTimeout);

  const get = (path: string, token: string, query: object = {}) =>
    api.get(`${base}${path}`).auth(token, { type: "bearer" }).query(query);

  it(
    "computes per-day measurements and comparison, rolling volume, streak, and consistency from real records",
    async () => {
      const result = await get("/analytics/overview", owner, range).expect(200);
      expect(result.headers["cache-control"]).toBe("no-store");
      expect(JSON.stringify(result.body)).not.toContain(syntheticNote);
      const data = analyticsOverviewResponseSchema.parse(result.body).data;
      expect(data.range).toEqual(range);
      expect(data.totals).toEqual({
        workouts: 3,
        volumeGramReps: 2_450_000,
        durationSeconds: 270,
        recordEvents: 9,
      });
      expect(data.measurements).toEqual({
        weightedSets: 5,
        weightedReps: 39,
        bodyweightSets: 1,
        bodyweightReps: 12,
        assistedSets: 1,
        assistedReps: 7,
        minimumAssistanceGrams: 0,
        timedSets: 1,
        timedSeconds: 45,
      });
      expect(data.previousPeriod.range).toEqual({
        from: "2025-03-04",
        to: "2025-03-08",
        timezone: ny,
      });
      expect(data.previousPeriod.workouts).toEqual({
        current: 3,
        prior: 1,
        change: 2,
        percentChange: 200,
      });
      expect(data.previousPeriod.volumeGramReps).toEqual({
        current: 2_450_000,
        prior: 400_000,
        change: 2_050_000,
        percentChange: 512.5,
      });
      expect(data.streaks).toEqual({ currentDays: 3, longestDays: 3 });
      expect(data.consistency).toEqual({ eligibleDays: 4, activeDays: 3, score: 75 });
      expect(data.recentWorkouts.map(({ id }) => id)).toEqual(
        [sessionC, sessionB, sessionA].map(String),
      );
      expect(data.series).toEqual([
        {
          from: "2025-03-08",
          to: "2025-03-10",
          workouts: 2,
          volumeGramReps: 2_380_000,
          durationSeconds: 150,
          rollingAverageVolumeGramReps: 2_780_000 / 7,
        },
        {
          from: "2025-03-10",
          to: "2025-03-12",
          workouts: 1,
          volumeGramReps: 70_000,
          durationSeconds: 120,
          rollingAverageVolumeGramReps: 2_850_000 / 7,
        },
      ]);
      const monthly = analyticsOverviewResponseSchema.parse(
        (
          await get("/analytics/overview", owner, {
            from: "2025-02-28",
            to: "2025-03-02",
            bucket: "month",
          }).expect(200)
        ).body,
      ).data;
      expect(monthly.series.map(({ from, to, workouts }) => ({ from, to, workouts }))).toEqual([
        { from: "2025-02-28", to: "2025-03-01", workouts: 0 },
        { from: "2025-03-01", to: "2025-03-02", workouts: 1 },
      ]);
      expect(monthly.previousPeriod.workouts.percentChange).toBeNull();

      const dates = { from: "2025-03-09", to: "2025-03-10" };
      const local = analyticsActivityResponseSchema.parse(
        (await get("/analytics/activity", owner, dates).expect(200)).body,
      ).data;
      const utc = analyticsActivityResponseSchema.parse(
        (await get("/analytics/activity", owner, { ...dates, timezone: "UTC" }).expect(200)).body,
      ).data;
      expect(local.range.timezone).toBe(ny);
      expect(local.days[0]).toMatchObject({
        date: "2025-03-09",
        workouts: 1,
        volumeGramReps: 1_050_000,
      });
      expect(utc.days[0]).toMatchObject({
        date: "2025-03-09",
        workouts: 1,
        volumeGramReps: 1_330_000,
      });
      const activity = analyticsActivityResponseSchema.parse(
        (await get("/analytics/activity", owner, range).expect(200)).body,
      ).data;
      expect(activity.days.map(({ workouts }) => workouts)).toEqual([1, 1, 1, 0]);
      expect(activity.days[3]?.measurements.minimumAssistanceGrams).toBeNull();
    },
    testTimeout,
  );

  it(
    "returns strength provenance and conserves muscle volume across snapshots",
    async () => {
      const strength = analyticsStrengthResponseSchema.parse(
        (
          await get("/analytics/strength", owner, {
            ...range,
            exerciseId: bench.toHexString(),
          }).expect(200)
        ).body,
      ).data;
      expect(strength.points).toMatchObject([
        {
          date: "2025-03-08",
          observations: 3,
          maxLoadGrams: 70_000,
          estimatedOneRepMaxGrams: 2_450_000 / 30,
          maxLoadSource: { workoutId: String(sessionA) },
          volumeGramReps: 1_330_000,
        },
        {
          date: "2025-03-09",
          observations: 1,
          maxLoadGrams: 70_000,
          estimatedOneRepMaxGrams: null,
          estimatedOneRepMaxSource: null,
          volumeGramReps: 1_050_000,
        },
        {
          date: "2025-03-10",
          observations: 1,
          maxLoadGrams: 70_000,
          estimatedOneRepMaxGrams: 70_000,
          volumeGramReps: 70_000,
        },
        {
          date: "2025-03-11",
          observations: 0,
          maxLoadGrams: null,
          estimatedOneRepMaxGrams: null,
          volumeGramReps: 0,
        },
      ]);
      const report = analyticsMusclesResponseSchema.parse(
        (await get("/analytics/muscles", owner, range).expect(200)).body,
      ).data;
      expect(
        report.distribution.reduce((sum, metric) => sum + metric.allocatedVolumeGramReps, 0),
      ).toBe(2_450_000);
      expect(report.distribution).toEqual(
        expect.arrayContaining([
          { muscle: "chest", workouts: 3, allocatedVolumeGramReps: 1_715_000 },
          { muscle: "shoulders", workouts: 3, allocatedVolumeGramReps: 367_500 },
          { muscle: "core", workouts: 1, allocatedVolumeGramReps: 0 },
          { muscle: "back", workouts: 1, allocatedVolumeGramReps: 0 },
        ]),
      );
      const filtered = analyticsMusclesResponseSchema.parse(
        (await get("/analytics/muscles", owner, { ...range, muscle: "chest" }).expect(200)).body,
      ).data;
      expect(filtered.weekly).toEqual([
        {
          from: "2025-03-08",
          to: "2025-03-10",
          muscles: [{ muscle: "chest", workouts: 2, allocatedVolumeGramReps: 1_666_000 }],
        },
        {
          from: "2025-03-10",
          to: "2025-03-12",
          muscles: [{ muscle: "chest", workouts: 1, allocatedVolumeGramReps: 49_000 }],
        },
      ]);
    },
    testTimeout,
  );

  it(
    "replays strict record improvements, holds earlier ties, and scopes opaque cursors",
    async () => {
      const exerciseId = bench.toHexString();
      const current = recordsResponseSchema.parse(
        (await get("/records", owner, { exerciseId }).expect(200)).body,
      ).data;
      expect(current).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind: "maxLoad", workoutId: String(sessionA), value: 70_000 }),
          expect.objectContaining({
            kind: "bestWorkoutVolume",
            workoutId: String(sessionA),
            value: 1_330_000,
          }),
          expect.objectContaining({
            kind: "bestSetVolume",
            workoutId: String(sessionB),
            value: 1_050_000,
          }),
          expect.objectContaining({
            kind: "maxRepsAtLoad",
            workoutId: String(sessionB),
            weightBucketGrams: 70_000,
            value: 15,
          }),
        ]),
      );
      const projectedMax = recordsResponseSchema.parse(
        (await get("/records", owner, { exerciseId, kind: "maxLoad" }).expect(200)).body,
      );
      expect(projectedMax.data).toEqual(current.filter(({ kind }) => kind === "maxLoad"));
      expect(
        recordsResponseSchema.parse(
          (await get("/records", outsider, { exerciseId, kind: "maxLoad" }).expect(200)).body,
        ).data,
      ).toEqual([expect.objectContaining({ kind: "maxLoad", value: 200_000 })]);
      const filter = { ...range, exerciseId, limit: 5 };
      const first = recordsResponseSchema.parse(
        (await get("/records/timeline", owner, filter).expect(200)).body,
      );
      expect(first.data).toHaveLength(5);
      expect(first.meta.nextCursor).toBeTruthy();
      const second = recordsResponseSchema.parse(
        (
          await get("/records/timeline", owner, {
            ...filter,
            cursor: first.meta.nextCursor,
          }).expect(200)
        ).body,
      );
      const combined = [...first.data, ...second.data];
      expect(combined).toHaveLength(9);
      expect(
        new Set(
          combined.map(
            ({ kind, workoutId, weightBucketGrams }) => `${kind}/${workoutId}/${weightBucketGrams}`,
          ),
        ).size,
      ).toBe(9);
      expect(combined.some(({ workoutId }) => workoutId === String(sessionC))).toBe(false);
      expect(second.meta.hasMore).toBe(false);
      const wrong = await get("/records/timeline", outsider, {
        ...filter,
        cursor: first.meta.nextCursor,
      }).expect(400);
      expect(apiErrorResponseSchema.parse(wrong.body).error.code).toBe("INVALID_CURSOR");
      await get("/records/timeline", owner, {
        ...filter,
        kind: "maxLoad",
        cursor: first.meta.nextCursor,
      }).expect(400);
    },
    testTimeout,
  );

  it(
    "validates ranges and returns predictable empty data scoped to the authenticated account",
    async () => {
      await api.get(`${base}/analytics/overview`).expect(401);
      await get("/analytics/activity", owner, { from: "2025-02-29" }).expect(422);
      await get("/analytics/activity", owner, { from: "2025-03-12", to: "2025-03-08" }).expect(422);
      await get("/analytics/activity", owner, { from: "2024-01-01", to: "2025-01-02" }).expect(422);
      await get("/analytics/overview", owner, { timezone: "Invalid/Zone" }).expect(422);
      await get("/analytics/overview", owner, {
        ownerId: new Types.ObjectId().toHexString(),
      }).expect(422);
      await get("/analytics/strength", owner, { ...range, exerciseId: "wrong" }).expect(422);
      await get("/records", owner, { limit: 101 }).expect(422);
      const filtered = analyticsOverviewResponseSchema.parse(
        (await get("/analytics/overview", outsider, range).expect(200)).body,
      ).data;
      expect(filtered.totals).toMatchObject({ workouts: 1, volumeGramReps: 2_000_000 });
      const empty = analyticsOverviewResponseSchema.parse(
        (
          await get("/analytics/overview", owner, { from: "2025-04-01", to: "2025-04-03" }).expect(
            200,
          )
        ).body,
      ).data;
      expect(empty.totals).toEqual({
        workouts: 0,
        volumeGramReps: 0,
        durationSeconds: 0,
        recordEvents: 0,
      });
      expect(empty.consistency).toEqual({ activeDays: 0, eligibleDays: 0, score: null });
      expect(empty.streaks).toEqual({ currentDays: 3, longestDays: 3 });
      const defaulted = analyticsActivityResponseSchema.parse(
        (await get("/analytics/activity", owner).expect(200)).body,
      ).data;
      expect(defaulted.range).toEqual({ from: "2025-02-10", to: "2025-03-12", timezone: ny });
      expect(defaulted.days).toHaveLength(30);
    },
    testTimeout,
  );

  it(
    "recomputes from workout creation, completion, edit, and deletion using ordinary API writes",
    async () => {
      const user = await register();
      const token = user.accessToken;
      const custom = exerciseResponseSchema.parse(
        (
          await api
            .post(`${base}/exercises`)
            .auth(token, { type: "bearer" })
            .send({
              name: "Fixture Overhead Press",
              primaryMuscle: "shoulders",
              secondaryMuscles: ["triceps"],
              equipment: ["dumbbell"],
              category: "compound",
              difficulty: "intermediate",
              measurementType: "weighted",
              instructions: ["Press upward from shoulder level."],
            })
            .expect(201)
        ).body,
      ).data;
      const from = new Date().toISOString().slice(0, 10);
      const filters = { from, timezone: "UTC" };
      const workoutPath = `${base}/workouts`;
      const draft = workoutResponseSchema.parse(
        (
          await api
            .post(workoutPath)
            .auth(token, { type: "bearer" })
            .set("Idempotency-Key", randomUUID())
            .send({})
            .expect(201)
        ).body,
      ).data;
      const workoutUrl = `${workoutPath}/${draft.id}`;
      const entryId = randomUUID();
      const sets = [weight(50_000, 5)];
      const saved = workoutResponseSchema.parse(
        (
          await api
            .patch(workoutUrl)
            .auth(token, { type: "bearer" })
            .send({
              revision: draft.revision,
              exercises: [{ entryId, exerciseId: custom.id, sets }],
            })
            .expect(200)
        ).body,
      ).data;
      async function totals() {
        return analyticsOverviewResponseSchema.parse(
          (await get("/analytics/overview", token, filters).expect(200)).body,
        ).data.totals;
      }
      expect(await totals()).toMatchObject({ workouts: 0, recordEvents: 0 });
      const completed = workoutResponseSchema.parse(
        (
          await api
            .post(`${workoutUrl}/complete`)
            .auth(token, { type: "bearer" })
            .set("Idempotency-Key", randomUUID())
            .send({ revision: saved.revision })
            .expect(200)
        ).body,
      ).data;
      expect(await totals()).toMatchObject({
        workouts: 1,
        volumeGramReps: 250_000,
        recordEvents: 5,
      });
      const edited = workoutResponseSchema.parse(
        (
          await api
            .patch(workoutUrl)
            .auth(token, { type: "bearer" })
            .send({
              revision: completed.revision,
              exercises: [
                { entryId, exerciseId: custom.id, sets: [{ ...sets[0], loadGrams: 60_000 }] },
              ],
            })
            .expect(200)
        ).body,
      ).data;
      const records = recordsResponseSchema.parse(
        (await get("/records", token, { exerciseId: custom.id, kind: "maxLoad" }).expect(200)).body,
      );
      expect(records.data).toEqual([
        expect.objectContaining({ value: 60_000, workoutId: edited.id }),
      ]);
      expect(await totals()).toMatchObject({ workouts: 1, volumeGramReps: 300_000 });
      const isolation = recordsResponseSchema.parse(
        (await get("/records", outsider, { exerciseId: custom.id }).expect(200)).body,
      );
      expect(isolation.data).toEqual([]);
      await api
        .delete(workoutUrl)
        .auth(token, { type: "bearer" })
        .set("If-Match", `"${edited.revision}"`)
        .expect(204);
      expect(await totals()).toEqual({
        workouts: 0,
        volumeGramReps: 0,
        durationSeconds: 0,
        recordEvents: 0,
      });
      expect(
        recordsResponseSchema.parse(
          (await get("/records", token, { exerciseId: custom.id }).expect(200)).body,
        ).data,
      ).toEqual([]);
    },
    testTimeout,
  );
});
