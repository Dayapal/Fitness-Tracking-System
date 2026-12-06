import { Temporal } from "@js-temporal/polyfill";
import type {
  AnalyticsActivity,
  AnalyticsMuscles,
  AnalyticsOverview,
  AnalyticsRangeQuery,
  AnalyticsStrength,
  MusclesQuery,
  OverviewQuery,
  RecordEvent,
  RecordsQuery,
  RecordsTimelineQuery,
  StrengthQuery,
} from "@repmetrics/shared/analytics";
import type { Connection } from "mongoose";
import {
  calendarBuckets,
  calendarDays,
  rangeDto,
  resolveRange,
  streaks,
  utcBoundary,
} from "./calendar.ts";
import {
  addMuscleWorkout,
  addStrength,
  emptyMeasurements,
  emptyMuscles,
  emptyStrengthPoint,
  emptyTotals,
  sumDays,
  workoutMuscles,
} from "./metrics.ts";
import { recordPage, replayWorkout } from "./records.ts";
import { createAnalyticsSource } from "./source.ts";
import type { ActivityDay } from "./source.ts";

function dayMap(rows: ActivityDay[]) {
  return new Map(rows.map((day) => [day.date, day]));
}

function* daysIn(
  days: ReturnType<typeof dayMap>,
  from: Temporal.PlainDate,
  to: Temporal.PlainDate,
) {
  for (const day of calendarDays(from, to)) {
    const date = day.toString();
    yield days.get(date) ?? { date, ...emptyTotals(), measurements: emptyMeasurements() };
  }
}

function comparison(current: number, prior: number) {
  return {
    current,
    prior,
    change: current - prior,
    percentChange: prior ? ((current - prior) / prior) * 100 : null,
  };
}

export function createAnalyticsService(connection: Connection, now = () => new Date()) {
  const source = createAnalyticsSource(connection);

  async function activity(
    ownerId: string,
    timezone: string,
    query: AnalyticsRangeQuery,
  ): Promise<AnalyticsActivity> {
    const { from, to, timezone: zone, range } = resolveRange(query, timezone, now());
    const days = dayMap(
      await source.days(
        ownerId,
        { from: utcBoundary(from, zone), to: utcBoundary(to, zone) },
        zone,
      ),
    );
    return { range, days: [...daysIn(days, from, to)] };
  }

  async function strength(
    ownerId: string,
    timezone: string,
    query: StrengthQuery,
  ): Promise<AnalyticsStrength> {
    const { from, to, timezone: zone, range } = resolveRange(query, timezone, now());
    const { exerciseId } = query;
    const points = new Map(
      [...calendarDays(from, to)].map((day) => [
        day.toString(),
        emptyStrengthPoint(day.toString()),
      ]),
    );
    for await (const workout of source.evidence(
      ownerId,
      { from: utcBoundary(from, zone), to: utcBoundary(to, zone) },
      zone,
      { exerciseId, weightedOnly: true },
    )) {
      const point = points.get(workout.date);
      if (point) addStrength(point, workout);
    }
    return { range, exerciseId, points: [...points.values()] };
  }

  async function muscleTrends(
    ownerId: string,
    timezone: string,
    query: MusclesQuery,
  ): Promise<AnalyticsMuscles> {
    const { from, to, timezone: zone, range } = resolveRange(query, timezone, now());
    const total = emptyMuscles(query.muscle);
    const byDay = new Map<string, ReturnType<typeof emptyMuscles>>();
    const weekly = [...calendarBuckets(from, to, "week")].map(({ start, end }) => {
      const bucket = emptyMuscles(query.muscle);
      for (const date of calendarDays(start, end)) byDay.set(date.toString(), bucket);
      return { from: start.toString(), to: end.toString(), muscles: [...bucket.values()] };
    });
    for await (const workout of source.evidence(
      ownerId,
      { from: utcBoundary(from, zone), to: utcBoundary(to, zone) },
      zone,
    )) {
      const bucket = byDay.get(workout.date);
      if (!bucket) continue;
      const estimate = workoutMuscles(workout);
      addMuscleWorkout(total, estimate);
      addMuscleWorkout(bucket, estimate);
    }
    return { range, distribution: [...total.values()], weekly };
  }

  async function overview(
    ownerId: string,
    timezone: string,
    query: OverviewQuery,
  ): Promise<AnalyticsOverview> {
    const { from, to, today, timezone: zone, length, range } = resolveRange(query, timezone, now());
    const firstComparisonDay = from.subtract({ days: length });
    const priorStart = firstComparisonDay.toString();
    const firstReadDay = from.subtract({ days: Math.max(6, length) });
    const upper = utcBoundary(to, zone);
    return source.withSnapshot(async (session) => {
      const trainingDates = await source.trainingDates(
        ownerId,
        utcBoundary(today.add({ days: 1 }), zone),
        zone,
        session,
      );
      const dayRows = await source.days(
        ownerId,
        { from: utcBoundary(firstReadDay, zone), to: upper },
        zone,
        session,
      );
      const days = dayMap(dayRows);
      const { totals, measurements } = sumDays(daysIn(days, from, to));
      const prior = sumDays(daysIn(days, firstComparisonDay, from)).totals;
      const elapsedDays = [...calendarDays(from, to)].filter(
        (date) => Temporal.PlainDate.compare(date, today) <= 0,
      );
      const activeDays = elapsedDays.filter(
        (date) => (days.get(date.toString())?.workouts ?? 0) > 0,
      ).length;
      const eligibleDays = elapsedDays.length;
      const series = [...calendarBuckets(from, to, query.bucket)].map(({ start, end }) => {
        const bucket = sumDays(daysIn(days, start, end)).totals;
        const previousSeven = sumDays(daysIn(days, end.subtract({ days: 7 }), end)).totals
          .volumeGramReps;
        return {
          from: start.toString(),
          to: end.toString(),
          ...bucket,
          rollingAverageVolumeGramReps: previousSeven / 7,
        };
      });

      const muscleSummary = emptyMuscles();
      const best = new Map<string, RecordEvent>();
      let recordEvents = 0;
      let priorEvents = 0;
      for await (const workout of source.evidence(ownerId, { to: upper }, zone, { session })) {
        const improvements = replayWorkout(workout, best).length;
        if (workout.date >= range.from && workout.date < range.to) {
          recordEvents += improvements;
          addMuscleWorkout(muscleSummary, workoutMuscles(workout));
        } else if (workout.date >= priorStart && workout.date < range.from) {
          priorEvents += improvements;
        }
      }
      const recentWorkouts = await source.recent(
        ownerId,
        { from: utcBoundary(from, zone), to: upper },
        session,
      );
      return {
        range,
        totals: { ...totals, recordEvents },
        measurements,
        series,
        recentWorkouts,
        previousPeriod: {
          range: rangeDto(firstComparisonDay, from, zone),
          workouts: comparison(totals.workouts, prior.workouts),
          volumeGramReps: comparison(totals.volumeGramReps, prior.volumeGramReps),
          durationSeconds: comparison(totals.durationSeconds, prior.durationSeconds),
          recordEvents: comparison(recordEvents, priorEvents),
        },
        streaks: streaks(trainingDates, today),
        consistency: {
          activeDays,
          eligibleDays,
          score: eligibleDays ? (activeDays / eligibleDays) * 100 : null,
        },
        muscleSummary: [...muscleSummary.values()],
      };
    });
  }

  async function records(ownerId: string, query: RecordsQuery) {
    const { exerciseId, kind } = query;
    const page = recordPage(query, ["current-records", ownerId, exerciseId, kind]);
    const best = new Map<string, RecordEvent>();
    for await (const workout of source.evidence(ownerId, {}, "UTC", {
      exerciseId,
      weightedOnly: true,
    }))
      replayWorkout(workout, best, kind);
    page.collect(best.values());
    return page.finish();
  }

  async function recordTimeline(ownerId: string, timezone: string, query: RecordsTimelineQuery) {
    const { exerciseId, kind } = query;
    const { to, range, timezone: zone } = resolveRange(query, timezone, now());
    const page = recordPage(query, ["record-timeline", ownerId, exerciseId, kind, range]);
    const best = new Map<string, RecordEvent>();
    for await (const workout of source.evidence(ownerId, { to: utcBoundary(to, zone) }, zone, {
      exerciseId,
      weightedOnly: true,
    })) {
      const events = replayWorkout(workout, best, kind);
      if (events.length && workout.date >= range.from && workout.date < range.to)
        page.collect(events);
    }
    return page.finish();
  }

  return { overview, activity, strength, muscleTrends, records, recordTimeline };
}

export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
