import { z } from "zod";
import { objectIdSchema, timezoneSchema } from "./auth.ts";
import { exerciseMeasurements, muscles } from "./exercises.ts";

export const workoutLimits = {
  exercises: 50,
  setsPerExercise: 30,
  sets: 300,
  durationSeconds: 604800,
} as const;
export const workoutTypes = ["strength", "yoga", "mobility"] as const;
export const setSides = ["left", "right", "both"] as const;
export const workoutTitleSchema = z.string().trim().min(1).max(120);
export const workoutStatusSchema = z.enum(["draft", "completed"]);
export const workoutRevisionSchema = z.int().min(0).max(Number.MAX_SAFE_INTEGER);
const instant = z.iso.datetime({ offset: true });

export const workoutSetSchema = z.strictObject({
  setId: z.uuid(),
  completed: z.boolean(),
  reps: z.int().min(1).max(1000).optional(),
  loadGrams: z.int().min(1).max(1_000_000).optional(),
  assistanceGrams: z.int().min(0).max(1_000_000).optional(),
  seconds: z.int().min(1).max(86400).optional(),
  restSeconds: z.int().min(0).max(3600).optional(),
  rpe: z.number().min(1).max(10).optional(),
  side: z.enum(setSides).optional(),
});
export type WorkoutSet = z.infer<typeof workoutSetSchema>;
export type WorkoutMeasurement = (typeof exerciseMeasurements)[number];

export function workoutSetIssue(set: WorkoutSet, measurement: WorkoutMeasurement) {
  if (
    (measurement !== "weighted" && set.loadGrams !== undefined) ||
    (measurement !== "assisted" && set.assistanceGrams !== undefined) ||
    (measurement !== "timed" && set.seconds !== undefined) ||
    (measurement === "timed" && set.reps !== undefined)
  )
    return "These values do not match the exercise measurement.";
  if (!set.completed) return undefined;
  if (measurement === "timed")
    return set.seconds === undefined ? "Enter a duration before completing the set." : undefined;
  if (set.reps === undefined) return "Enter repetitions before completing the set.";
  if (measurement === "weighted" && set.loadGrams === undefined)
    return "Enter a load before completing the set.";
  if (measurement === "assisted" && set.assistanceGrams === undefined)
    return "Enter the assistance before completing the set.";
  return undefined;
}

const entryInput = z.strictObject({
  entryId: z.uuid(),
  exerciseId: objectIdSchema,
  sets: z.array(workoutSetSchema).max(workoutLimits.setsPerExercise),
});
export const exerciseSnapshotSchema = z.strictObject({
  name: z.string().trim().min(2).max(80),
  measurementType: z.enum(exerciseMeasurements),
  primaryMuscle: z.enum(muscles),
  secondaryMuscles: z.array(z.enum(muscles)).max(muscles.length - 1),
});
const workoutEntry = entryInput.extend({ snapshot: exerciseSnapshotSchema });

const entries = z
  .array(entryInput)
  .max(workoutLimits.exercises)
  .superRefine((value, context) => {
    const entryIds = new Set(value.map((entry) => entry.entryId));
    const setIds = value.flatMap((entry) => entry.sets.map((set) => set.setId));
    if (entryIds.size !== value.length || new Set(setIds).size !== setIds.length) {
      context.addIssue({
        code: "custom",
        message: "Exercise and set IDs must be unique within a workout.",
      });
    }
    if (setIds.length > workoutLimits.sets)
      context.addIssue({ code: "custom", message: "A workout can contain at most 300 sets." });
  });

export const workoutCreateSchema = z.strictObject({
  title: workoutTitleSchema.optional(),
  workoutType: z.enum(workoutTypes).optional(),
});
export const workoutCompleteSchema = z.strictObject({ revision: workoutRevisionSchema });
export const workoutPatchSchema = workoutCompleteSchema
  .extend({
    title: workoutTitleSchema.optional(),
    workoutType: z.enum(workoutTypes).optional(),
    notes: z.string().max(2000).optional(),
    exercises: entries.optional(),
    startedAt: instant.optional(),
    completedAt: instant.optional(),
  })
  .refine((value) => Object.keys(value).length > 1, "Choose a workout field to update.");

export const workoutSummarySchema = z.strictObject({
  id: objectIdSchema,
  title: workoutTitleSchema,
  workoutType: z.enum(workoutTypes).optional(),
  startedAt: instant,
  completedAt: instant.nullable(),
  durationSeconds: z.int().min(0).max(workoutLimits.durationSeconds).nullable(),
  exerciseCount: z.int().min(0).max(workoutLimits.exercises),
});
const workout = workoutSummarySchema.extend({
  status: workoutStatusSchema,
  revision: workoutRevisionSchema,
  notes: z.string().max(2000),
  exercises: z.array(workoutEntry).max(workoutLimits.exercises),
});
export const paginationQuerySchema = z.strictObject({
  limit: z
    .string()
    .regex(/^\d{1,3}$/)
    .transform(Number)
    .pipe(z.int().min(1).max(100))
    .prefault("25"),
  cursor: z.string().max(1024).optional(),
});
export const pageMetaSchema = z.strictObject({
  limit: z.int().min(1).max(100),
  nextCursor: z.string().nullable(),
  hasMore: z.boolean(),
});

export const workoutHistoryFiltersSchema = z.strictObject({
  q: z
    .string()
    .trim()
    .max(120)
    .refine((value) => !value.includes("\0"))
    .optional(),
  exerciseId: objectIdSchema.optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  timezone: timezoneSchema.optional(),
  sort: z.enum(["newest", "oldest"]).optional(),
});
export const workoutHistoryQuerySchema = workoutHistoryFiltersSchema.extend(
  paginationQuerySchema.shape,
);
export const exercisePerformanceQuerySchema = paginationQuerySchema;
export const workoutResponseSchema = z.strictObject({ data: workout });
export const activeWorkoutResponseSchema = z.strictObject({ data: workout.nullable() });
export const workoutHistoryResponseSchema = z.strictObject({
  data: z.array(workoutSummarySchema),
  meta: pageMetaSchema,
});
export const exercisePerformanceResponseSchema = z.strictObject({
  data: z.array(
    z.strictObject({
      workoutId: objectIdSchema,
      title: workoutTitleSchema,
      completedAt: instant,
      exercises: z.array(workoutEntry),
    }),
  ),
  meta: pageMetaSchema,
});

export type WorkoutExerciseInput = z.infer<typeof entryInput>;
export type ExerciseSnapshot = z.infer<typeof exerciseSnapshotSchema>;
export type WorkoutExercise = z.infer<typeof workoutEntry>;
export type WorkoutCreate = z.infer<typeof workoutCreateSchema>;
export type WorkoutPatch = z.infer<typeof workoutPatchSchema>;
export type WorkoutSummary = z.infer<typeof workoutSummarySchema>;
export type Workout = z.infer<typeof workout>;
export type WorkoutHistoryFilters = z.infer<typeof workoutHistoryFiltersSchema>;
export type WorkoutHistoryQuery = z.infer<typeof workoutHistoryQuerySchema>;
export type ExercisePerformanceQuery = z.infer<typeof exercisePerformanceQuerySchema>;
export type WorkoutHistoryResponse = z.infer<typeof workoutHistoryResponseSchema>;
export type ExercisePerformanceResponse = z.infer<typeof exercisePerformanceResponseSchema>;

const gramsPerPound = 453.59237;
export const loadGramsFrom = (weight: number, unit: "metric" | "imperial") =>
  Math.round(weight * (unit === "metric" ? 1000 : gramsPerPound));
export const loadGramsTo = (grams: number, unit: "metric" | "imperial") =>
  grams / (unit === "metric" ? 1000 : gramsPerPound);
