import { z } from "zod";
import { objectIdSchema, timezoneSchema } from "./auth.ts";
import { exerciseMeasurements } from "./exercises.ts";
import { recordKinds } from "./analytics.ts";
import {
  pageMetaSchema,
  paginationQuerySchema,
  workoutLimits,
  workoutSetSchema,
  workoutTitleSchema,
} from "./workouts.ts";

const day = z.iso.date();
const instant = z.iso.datetime();
const revision = z.int().nonnegative();
const folder = z.string().trim().max(60);
const notes = z.string().max(2000);
const name = workoutTitleSchema;
const exerciseName = z.string().min(2).max(80);
const measurement = z.enum(exerciseMeasurements);
const defaultSet = workoutSetSchema.omit({ setId: true, completed: true, rpe: true });
const entry = z.strictObject({
  exerciseId: objectIdSchema,
  sets: z.array(defaultSet).min(1).max(workoutLimits.setsPerExercise),
});
const entries = z
  .array(entry)
  .min(1)
  .max(workoutLimits.exercises)
  .refine(
    (exercises) =>
      exercises.reduce((total, exercise) => total + exercise.sets.length, 0) <= workoutLimits.sets,
    "Use up to 300 sets.",
  );
export const starterKeys = [
  "push-day",
  "pull-day",
  "leg-day",
  "upper-body",
  "lower-body",
  "full-body",
  "push-pull-legs",
] as const;
export const templateInputSchema = z.strictObject({
  name,
  folder: folder.optional(),
  notes: notes.optional(),
  exercises: entries,
});
export const templateCreateSchema = z.union([
  templateInputSchema,
  z.strictObject({ starterKey: z.enum(starterKeys), name: name.optional() }),
]);
export const templatePatchSchema = templateInputSchema
  .partial()
  .extend({ revision })
  .refine((value) => Object.keys(value).length > 1, "Choose a template field to update.");
const templateEntry = entry.extend({
  name: exerciseName,
  measurementType: measurement,
  available: z.boolean(),
});
const template = z.strictObject({
  id: objectIdSchema,
  revision,
  name,
  folder,
  notes,
  exercises: z.array(templateEntry),
  updatedAt: instant,
});
const starter = z.strictObject({
  key: z.enum(starterKeys),
  name,
  exercises: z.array(templateEntry),
  available: z.boolean(),
});
export const templatesQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().max(120).optional(),
  folder: folder.optional(),
});
export const templateResponseSchema = z.strictObject({ data: template });
export const templatesResponseSchema = z.strictObject({
  data: z.array(template),
  meta: pageMetaSchema,
});
export const startersResponseSchema = z.strictObject({ data: z.array(starter) });

export const goalTypes = [
  "weeklyWorkouts",
  "monthlyVolume",
  "exerciseWeight",
  "exerciseReps",
  "consistencyDays",
  "exerciseStrength",
] as const;
export const goalStatuses = ["active", "achieved", "expired", "archived"] as const;
const goalType = z.enum(goalTypes);
const goalStatus = z.enum(goalStatuses);
export const goalInputSchema = z
  .strictObject({
    name,
    type: goalType,
    target: z.int().positive().max(9_000_000_000_000),
    exerciseId: objectIdSchema.optional(),
    windowStart: day,
    windowEndExclusive: day,
  })
  .superRefine((value, ctx) => {
    if (value.type.startsWith("exercise") !== Boolean(value.exerciseId))
      ctx.addIssue({
        code: "custom",
        path: ["exerciseId"],
        message: "Select an exercise for an exercise goal.",
      });
    const maximum = {
      weeklyWorkouts: 100,
      monthlyVolume: 9_000_000_000_000,
      exerciseWeight: 1_000_000,
      exerciseReps: 1000,
      consistencyDays: 366,
      exerciseStrength: 1_333_333,
    }[value.type];
    if (value.target > maximum)
      ctx.addIssue({
        code: "custom",
        path: ["target"],
        message: `Use a target of no more than ${maximum} in the stored unit.`,
      });
  });
export const goalPatchSchema = z
  .strictObject({ name: name.optional(), archive: z.literal(true).optional() })
  .refine((value) => Boolean(value.name || value.archive), "Choose a name or archive the goal.");
const goal = z.strictObject({
  id: objectIdSchema,
  name,
  type: goalType,
  target: z.int().positive(),
  exerciseId: objectIdSchema.optional(),
  exerciseName: exerciseName.optional(),
  timezone: timezoneSchema,
  status: goalStatus,
  windowStart: day,
  windowEndExclusive: day,
  observedValue: z.number().nonnegative(),
  progressPercent: z.number().min(0).max(100),
  achievedAt: instant.optional(),
  archivedAt: instant.optional(),
});
export const goalsQuerySchema = paginationQuerySchema.extend({ status: goalStatus.optional() });
export const goalResponseSchema = z.strictObject({ data: goal });
export const goalsResponseSchema = z.strictObject({ data: z.array(goal), meta: pageMetaSchema });

export const achievementKinds = ["personalRecord", "consistency", "goal"] as const;
const achievementKind = z.enum(achievementKinds);
const achievementEvidence = z.strictObject({
  workoutId: objectIdSchema,
  setId: z.uuid().optional(),
  exerciseId: objectIdSchema.optional(),
  goalId: objectIdSchema.optional(),
  recordKind: z.enum(recordKinds).optional(),
  streakDays: z.int().positive().optional(),
});
const achievement = z.strictObject({
  id: objectIdSchema,
  kind: achievementKind,
  achievementKey: z.string().min(1).max(120),
  name: z.string().min(1).max(180),
  earnedAt: instant,
  evidence: achievementEvidence,
});
export const achievementsQuerySchema = paginationQuerySchema.extend({
  kind: achievementKind.optional(),
});
export const achievementsResponseSchema = z.strictObject({
  data: z.array(achievement),
  meta: pageMetaSchema,
});

export type Template = z.infer<typeof template>;
export type TemplateCreate = z.infer<typeof templateCreateSchema>;
export type TemplateInput = z.infer<typeof templateInputSchema>;
export type TemplatePatch = z.infer<typeof templatePatchSchema>;
export type TemplatesQuery = z.infer<typeof templatesQuerySchema>;
export type TemplateSet = z.infer<typeof defaultSet>;
export type Starter = z.infer<typeof starter>;
export type GoalInput = z.infer<typeof goalInputSchema>;
export type Goal = z.infer<typeof goal>;
export type GoalPatch = z.infer<typeof goalPatchSchema>;
export type GoalsQuery = z.infer<typeof goalsQuerySchema>;
export type Achievement = z.infer<typeof achievement>;
export type AchievementsQuery = z.infer<typeof achievementsQuerySchema>;
