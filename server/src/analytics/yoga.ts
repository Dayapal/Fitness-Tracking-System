import { Temporal } from "@js-temporal/polyfill";
import { yogaAnalyticsQuerySchema } from "@repmetrics/shared";
import type { YogaAnalytics } from "@repmetrics/shared";
import { Router } from "express";
import { Types } from "mongoose";
import type { Connection } from "mongoose";
import { requireUser } from "../auth/access.ts";
import type { AuthService } from "../auth/service.ts";
import { ApiError } from "../http-error.ts";
import { validateInput } from "../http-input.ts";

function localDateOf(instant: Date, timezone: string) {
  return Temporal.Instant.fromEpochMilliseconds(instant.getTime())
    .toZonedDateTimeISO(timezone)
    .toPlainDate()
    .toString();
}

export function createYogaAnalyticsService(connection: Connection) {
  async function getSummary(
    ownerId: string,
    query: { from?: string | undefined; to?: string | undefined; timezone?: string | undefined },
    accountTimezone: string,
  ): Promise<YogaAnalytics> {
    const db = connection.db;
    if (!db) throw new ApiError(503, "SERVICE_UNAVAILABLE", "The database is unavailable.");
    const timezone = query.timezone ?? accountTimezone;
    const today = Temporal.Now.zonedDateTimeISO(timezone).toPlainDate();
    const toDate = query.to ? Temporal.PlainDate.from(query.to) : today.add({ days: 1 });
    const fromDate = query.from
      ? Temporal.PlainDate.from(query.from)
      : toDate.subtract({ days: 30 });
    const totalDays = Math.max(1, fromDate.until(toDate, { largestUnit: "days" }).days);
    if (totalDays > 366) {
      throw new ApiError(422, "INVALID_DATE_RANGE", "Choose a date range up to 366 days.");
    }
    const startInstant = new Date(
      fromDate.toZonedDateTime({ timeZone: timezone, plainTime: "00:00:00" }).epochMilliseconds,
    );
    const endInstant = new Date(
      toDate.toZonedDateTime({ timeZone: timezone, plainTime: "00:00:00" }).epochMilliseconds,
    );

    const rows = await db
      .collection("workouts")
      .find(
        {
          ownerId: new Types.ObjectId(ownerId),
          status: "completed",
          workoutType: { $in: ["yoga", "mobility"] },
          completedAt: { $gte: startInstant, $lt: endInstant },
        },
        {
          projection: {
            title: 1,
            workoutType: 1,
            completedAt: 1,
            durationSeconds: 1,
            exercises: 1,
          },
          sort: { completedAt: -1, _id: -1 },
          limit: 500,
        },
      )
      .toArray();

    let totalHoldSeconds = 0;
    let posesPracticed = 0;
    const activeDates = new Set<string>();
    const recentSessions: YogaAnalytics["recentSessions"] = [];

    for (const row of rows) {
      const completedAt = row.completedAt instanceof Date ? row.completedAt : null;
      if (!completedAt) continue;
      activeDates.add(localDateOf(completedAt, timezone));
      let sessionHold = 0;
      let sessionPoses = 0;
      const entries = Array.isArray(row.exercises) ? row.exercises : [];
      for (const entry of entries) {
        const sets = Array.isArray(entry.sets) ? entry.sets : [];
        const completedTimed = sets.filter(
          (set: { completed?: boolean; seconds?: number }) =>
            set.completed && typeof set.seconds === "number",
        );
        if (completedTimed.length) {
          sessionPoses += 1;
          for (const set of completedTimed) sessionHold += set.seconds as number;
        }
      }
      totalHoldSeconds += sessionHold;
      posesPracticed += sessionPoses;
      if (recentSessions.length < 5) {
        recentSessions.push({
          workoutId: row._id.toHexString(),
          title: typeof row.title === "string" ? row.title : "Yoga session",
          workoutType: typeof row.workoutType === "string" ? row.workoutType : "yoga",
          completedAt: completedAt.toISOString(),
          durationSeconds: typeof row.durationSeconds === "number" ? row.durationSeconds : 0,
          holdSeconds: sessionHold,
          poseCount: sessionPoses,
        });
      }
    }

    const activeDays = activeDates.size;
    return {
      range: {
        from: fromDate.toString(),
        to: toDate.toString(),
        timezone,
      },
      sessions: rows.length,
      totalHoldSeconds,
      posesPracticed,
      activeDays,
      totalDays,
      consistencyPercent: Number(((activeDays / totalDays) * 100).toFixed(1)),
      recentSessions,
    };
  }

  return { getSummary };
}

export type YogaAnalyticsService = ReturnType<typeof createYogaAnalyticsService>;

export function createYogaAnalyticsRoutes(
  service: YogaAnalyticsService | undefined,
  auth: AuthService | undefined,
) {
  const router = Router();
  const requireAccount = requireUser(auth);

  router.get("/analytics/yoga", requireAccount, async (request, response) => {
    if (!service)
      throw new ApiError(503, "ANALYTICS_UNAVAILABLE", "Yoga analytics are unavailable.");
    const query = validateInput(request.query, yogaAnalyticsQuerySchema);
    const data = await service.getSummary(
      response.locals.user.id,
      query,
      response.locals.user.preferences.timezone,
    );
    response.json({ data });
  });

  return router;
}
