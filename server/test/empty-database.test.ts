import { randomBytes, randomUUID } from "node:crypto";
import { authResponseSchema, exerciseListResponseSchema } from "@repmetrics/shared";
import {
  analyticsActivityResponseSchema,
  analyticsMusclesResponseSchema,
  analyticsOverviewResponseSchema,
  analyticsStrengthResponseSchema,
  recordsResponseSchema,
} from "@repmetrics/shared/analytics";
import {
  achievementsResponseSchema,
  goalsResponseSchema,
  startersResponseSchema,
  templatesResponseSchema,
} from "@repmetrics/shared/planning";
import {
  activeWorkoutResponseSchema,
  workoutHistoryResponseSchema,
} from "@repmetrics/shared/workouts";
import request from "supertest";
import { expect, it, vi } from "vitest";
import { createTestDatabaseUri } from "../../tests/database.ts";
import { createAnalyticsService } from "../src/analytics/service.ts";
import { createApp } from "../src/app.ts";
import { createAuthService } from "../src/auth/service.ts";
import { isDatabaseReady, openDatabase } from "../src/database.ts";
import { createExerciseService } from "../src/exercises/service.ts";
import { createPlanningService } from "../src/planning/service.ts";
import { createWorkoutService } from "../src/workouts/service.ts";

const uri = createTestDatabaseUri("api");
const origin = "http://127.0.0.1:5178";

it.skipIf(!uri)(
  "serves ready, empty account and training responses from a fresh MongoDB database",
  async () => {
    const connection = await openDatabase(uri);
    if (!connection) throw new Error("Missing integration database.");
    try {
      const service = await createAuthService(connection, randomBytes(32));
      const exercises = await createExerciseService(connection);
      const workouts = await createWorkoutService(connection);
      const planning = await createPlanningService(connection, workouts);
      const analytics = createAnalyticsService(connection);
      const api = request(
        createApp({
          authentication: { origin, service },
          exercises,
          workouts,
          planning,
          analytics,
          checkReadiness: () => isDatabaseReady(connection),
          logger: { info: vi.fn(), error: vi.fn() },
        }),
      );
      await api.get("/api/v1/health/ready").expect(200);

      const registration = await api
        .post("/api/v1/auth/register")
        .set("Origin", origin)
        .send({
          email: randomUUID() + "@example.test",
          password: randomBytes(24).toString("base64url"),
          displayName: "Unseeded test account",
        })
        .expect(201);
      const { accessToken } = authResponseSchema.parse(registration.body).data;
      const read = (route: string) =>
        api
          .get("/api/v1" + route)
          .auth(accessToken, { type: "bearer" })
          .expect(200);

      for (const [path, schema] of [
        ["/exercises", exerciseListResponseSchema],
        ["/workouts", workoutHistoryResponseSchema],
        ["/templates", templatesResponseSchema],
        ["/goals", goalsResponseSchema],
        ["/records", recordsResponseSchema],
        ["/records/timeline", recordsResponseSchema],
        ["/achievements", achievementsResponseSchema],
      ] as const) {
        const response = schema.parse((await read(path)).body);
        expect(response.data).toEqual([]);
        expect(response.meta).toMatchObject({ hasMore: false, nextCursor: null });
      }
      expect(
        activeWorkoutResponseSchema.parse((await read("/workouts/active")).body).data,
      ).toBeNull();
      const starters = startersResponseSchema.parse((await read("/templates/starters")).body).data;
      expect(starters).toHaveLength(7);
      expect(
        starters.every(({ available, exercises }) => !available && exercises.length === 0),
      ).toBe(true);

      const window = "?from=2026-02-02&to=2026-02-04&timezone=UTC";
      const overview = analyticsOverviewResponseSchema.parse(
        (await read("/analytics/overview" + window)).body,
      ).data;
      expect(overview.totals).toMatchObject({ workouts: 0, volumeGramReps: 0, recordEvents: 0 });
      expect(overview.streaks).toMatchObject({ currentDays: 0, longestDays: 0 });
      expect(overview.recentWorkouts).toEqual([]);
      const activity = analyticsActivityResponseSchema.parse(
        (await read("/analytics/activity" + window)).body,
      ).data;
      expect(activity.days.map(({ date, workouts }) => [date, workouts])).toEqual([
        ["2026-02-02", 0],
        ["2026-02-03", 0],
      ]);
      const strength = analyticsStrengthResponseSchema.parse(
        (await read("/analytics/strength" + window + "&exerciseId=" + "1".repeat(24))).body,
      ).data;
      expect(
        strength.points.map(({ maxLoadGrams, observations }) => [maxLoadGrams, observations]),
      ).toEqual([
        [null, 0],
        [null, 0],
      ]);
      const muscles = analyticsMusclesResponseSchema.parse(
        (await read("/analytics/muscles" + window)).body,
      ).data;
      expect(muscles.distribution.length).toBeGreaterThan(0);
      expect(
        muscles.distribution.every(
          ({ workouts, allocatedVolumeGramReps }) =>
            workouts === 0 && allocatedVolumeGramReps === 0,
        ),
      ).toBe(true);
    } finally {
      try {
        await connection.dropDatabase();
      } finally {
        await connection.close();
      }
    }
  },
  45_000,
);
