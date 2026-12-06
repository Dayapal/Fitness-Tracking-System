import { z } from "zod";
import { objectIdSchema, timezoneSchema } from "./auth.ts";
import { muscles } from "./exercises.ts";
import { pageMetaSchema, paginationQuerySchema, workoutSummarySchema } from "./workouts.ts";

export const recordKinds = [
  "maxLoad",
  "estimatedOneRepMax",
  "maxRepsAtLoad",
  "bestSetVolume",
  "bestWorkoutVolume",
] as const;
const recordKind = z.enum(recordKinds);
const muscle = z.enum(muscles);
const day = z.iso.date();
const count = z.int().nonnegative();
const nonnegative = z.number().nonnegative();
const source = z.strictObject({ workoutId: objectIdSchema, setId: z.uuid() });
export const analyticsRangeQuerySchema = z.strictObject({
  from: day.optional(),
  to: day.optional(),
  timezone: timezoneSchema.optional(),
});
export const overviewQuerySchema = analyticsRangeQuerySchema.extend({
  bucket: z.enum(["week", "month"]).default("week"),
});
export const strengthQuerySchema = analyticsRangeQuerySchema.extend({ exerciseId: objectIdSchema });
export const musclesQuerySchema = analyticsRangeQuerySchema.extend({ muscle: muscle.optional() });
export const recordsQuerySchema = paginationQuerySchema.extend({
  exerciseId: objectIdSchema.optional(),
  kind: recordKind.optional(),
});
export const recordsTimelineQuerySchema = recordsQuerySchema.extend(
  analyticsRangeQuerySchema.shape,
);

const range = z.strictObject({ from: day, to: day, timezone: timezoneSchema });
const totals = z.strictObject({ workouts: count, volumeGramReps: count, durationSeconds: count });
const measurements = z.strictObject({
  weightedSets: count,
  weightedReps: count,
  bodyweightSets: count,
  bodyweightReps: count,
  assistedSets: count,
  assistedReps: count,
  minimumAssistanceGrams: count.nullable(),
  timedSets: count,
  timedSeconds: count,
});
const overviewTotals = totals.extend({ recordEvents: count });
const comparison = z.strictObject({
  current: count,
  prior: count,
  change: z.int(),
  percentChange: z.number().nullable(),
});
const muscleMetric = z.strictObject({ muscle, allocatedVolumeGramReps: count, workouts: count });
const boundaries = range.omit({ timezone: true });

export const analyticsOverviewResponseSchema = z.strictObject({
  data: z.strictObject({
    range,
    totals: overviewTotals,
    measurements,
    previousPeriod: z.strictObject({
      range,
      workouts: comparison,
      volumeGramReps: comparison,
      durationSeconds: comparison,
      recordEvents: comparison,
    }),
    streaks: z.strictObject({ currentDays: count, longestDays: count }),
    consistency: z.strictObject({
      activeDays: count,
      eligibleDays: count,
      score: nonnegative.max(100).nullable(),
    }),
    series: z.array(
      boundaries.extend(totals.shape).extend({ rollingAverageVolumeGramReps: nonnegative }),
    ),
    recentWorkouts: z.array(workoutSummarySchema),
    muscleSummary: z.array(muscleMetric),
  }),
});
export const analyticsActivityResponseSchema = z.strictObject({
  data: z.strictObject({
    range,
    days: z.array(totals.extend({ date: day, measurements })),
  }),
});
export const analyticsStrengthResponseSchema = z.strictObject({
  data: z.strictObject({
    range,
    exerciseId: objectIdSchema,
    points: z.array(
      z.strictObject({
        date: day,
        maxLoadGrams: count.nullable(),
        estimatedOneRepMaxGrams: nonnegative.nullable(),
        volumeGramReps: count,
        observations: count,
        maxLoadSource: source.nullable(),
        estimatedOneRepMaxSource: source.nullable(),
      }),
    ),
  }),
});
export const analyticsMusclesResponseSchema = z.strictObject({
  data: z.strictObject({
    range,
    distribution: z.array(muscleMetric),
    weekly: z.array(boundaries.extend({ muscles: z.array(muscleMetric) })),
  }),
});
export const recordEventSchema = z.strictObject({
  kind: recordKind,
  workoutId: objectIdSchema,
  setId: z.uuid().optional(),
  exerciseId: objectIdSchema,
  exerciseName: z.string().min(2).max(80),
  value: nonnegative,
  weightBucketGrams: count.optional(),
  occurredAt: z.iso.datetime(),
  estimated: z.boolean(),
});
export const recordsResponseSchema = z.strictObject({
  data: z.array(recordEventSchema),
  meta: pageMetaSchema,
});

export type AnalyticsRangeQuery = z.infer<typeof analyticsRangeQuerySchema>;
export type OverviewQuery = z.infer<typeof overviewQuerySchema>;
export type StrengthQuery = z.infer<typeof strengthQuerySchema>;
export type MusclesQuery = z.infer<typeof musclesQuerySchema>;
export type RecordsQuery = z.infer<typeof recordsQuerySchema>;
export type RecordsTimelineQuery = z.infer<typeof recordsTimelineQuerySchema>;
export type AnalyticsOverview = z.infer<typeof analyticsOverviewResponseSchema>["data"];
export type AnalyticsActivity = z.infer<typeof analyticsActivityResponseSchema>["data"];
export type AnalyticsStrength = z.infer<typeof analyticsStrengthResponseSchema>["data"];
export type AnalyticsMuscles = z.infer<typeof analyticsMusclesResponseSchema>["data"];
export type RecordEvent = z.infer<typeof recordEventSchema>;
export type RecordsResponse = z.infer<typeof recordsResponseSchema>;
