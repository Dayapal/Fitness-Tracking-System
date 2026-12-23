import { z } from "zod";
import { objectIdSchema } from "./auth.ts";
import { exerciseDifficulties } from "./exercises.ts";

export const yogaRoutineCategories = [
  "morning",
  "beginner",
  "full_body",
  "flexibility",
  "flow",
  "relaxation",
  "mobility",
  "sun_salutation",
] as const;

export const yogaRoutineStepSchema = z.strictObject({
  poseKey: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(2).max(100),
  sanskritName: z.string().trim().min(2).max(100).optional(),
  durationSeconds: z.int().min(10).max(900),
  sides: z.enum(["both", "each"]).optional(),
  transition: z.string().trim().min(2).max(200),
  cue: z.string().trim().min(2).max(260),
  breathCue: z.string().trim().min(2).max(180).optional(),
  exerciseId: objectIdSchema.optional(),
});

export const yogaRoutineSchema = z.strictObject({
  routineKey: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(2).max(100),
  category: z.enum(yogaRoutineCategories),
  difficulty: z.enum(exerciseDifficulties),
  totalMinutes: z.int().min(3).max(90),
  description: z.string().trim().min(4).max(400),
  focusAreas: z.array(z.string().trim().min(2).max(60)).min(1).max(6),
  precautions: z.array(z.string().trim().min(2).max(240)).min(1).max(6),
  steps: z.array(yogaRoutineStepSchema).min(2).max(30),
});

export const yogaRoutineQuerySchema = z.strictObject({
  category: z.enum(yogaRoutineCategories).optional(),
  difficulty: z.enum(exerciseDifficulties).optional(),
});

export const yogaRoutineResponseSchema = z.strictObject({ data: yogaRoutineSchema });
export const yogaRoutineListResponseSchema = z.strictObject({
  data: z.array(yogaRoutineSchema),
});

export type YogaRoutineCategory = (typeof yogaRoutineCategories)[number];
export type YogaRoutineStep = z.infer<typeof yogaRoutineStepSchema>;
export type YogaRoutine = z.infer<typeof yogaRoutineSchema>;
export type YogaRoutineQuery = z.infer<typeof yogaRoutineQuerySchema>;
