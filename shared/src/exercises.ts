import { z } from "zod";
import { objectIdSchema } from "./auth.ts";

export const muscles = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "quadriceps",
  "hamstrings",
  "glutes",
  "calves",
  "core",
  "forearms",
] as const;
export const equipmentOptions = [
  "none",
  "barbell",
  "dumbbell",
  "kettlebell",
  "cable",
  "machine",
  "bench",
  "rack",
  "pullup_bar",
  "bands",
  "parallel_bars",
  "box",
  "ez_bar",
] as const;
export const exerciseCategories = ["compound", "isolation", "stability"] as const;
export const exerciseDifficulties = ["beginner", "intermediate", "advanced"] as const;
export const exerciseMeasurements = ["weighted", "bodyweight", "assisted", "timed"] as const;
export const exerciseScopes = ["all", "catalog", "custom"] as const;

const muscleSchema = z.enum(muscles);
const equipmentSchema = z.enum(equipmentOptions);
const unique = (values: string[]) => new Set(values).size === values.length;
const singleLine = (value: string) =>
  [...value].every((character) => {
    const code = character.charCodeAt(0);
    return code >= 32 && code !== 127;
  });

export const exerciseFieldsSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .refine(singleLine, "Use a single line for the exercise name."),
  primaryMuscle: muscleSchema,
  secondaryMuscles: z
    .array(muscleSchema)
    .max(muscles.length - 1)
    .refine(unique, "Choose each muscle only once."),
  equipment: z
    .array(equipmentSchema)
    .min(1)
    .max(4)
    .refine(unique, "Choose each equipment type only once.")
    .refine(
      (values) => !values.includes("none") || values.length === 1,
      "No equipment must be selected on its own.",
    ),
  category: z.enum(exerciseCategories),
  difficulty: z.enum(exerciseDifficulties),
  instructions: z.array(z.string().trim().min(1).max(280)).min(1).max(8),
  measurementType: z.enum(exerciseMeasurements),
});

function validateMuscles(
  exercise: { primaryMuscle?: string | undefined; secondaryMuscles?: string[] | undefined },
  context: z.RefinementCtx,
) {
  if (exercise.primaryMuscle && exercise.secondaryMuscles?.includes(exercise.primaryMuscle)) {
    context.addIssue({
      code: "custom",
      path: ["secondaryMuscles"],
      message: "A secondary muscle must differ from the primary muscle.",
    });
  }
}

export const exerciseInputSchema = exerciseFieldsSchema.superRefine(validateMuscles);
export const exercisePatchSchema = exerciseFieldsSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Choose a field to update.")
  .superRefine(validateMuscles);
export const exerciseDtoSchema = exerciseFieldsSchema
  .extend({ id: objectIdSchema, isCustom: z.boolean() })
  .superRefine(validateMuscles);

export const exerciseFiltersSchema = z.strictObject({
  q: z
    .string()
    .trim()
    .max(80)
    .refine((value) => !value.includes("\0"), "Enter valid search text.")
    .optional(),
  muscle: muscleSchema.optional(),
  equipment: equipmentSchema.optional(),
  category: z.enum(exerciseCategories).optional(),
  difficulty: z.enum(exerciseDifficulties).optional(),
  measurementType: z.enum(exerciseMeasurements).optional(),
  scope: z.enum(exerciseScopes).optional(),
});

export const exerciseQuerySchema = exerciseFiltersSchema.extend({
  limit: z
    .string()
    .regex(/^\d{1,3}$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(100))
    .prefault("25"),
  cursor: z.string().max(1024).optional(),
});

export const exerciseResponseSchema = z.strictObject({ data: exerciseDtoSchema });
export const exerciseListResponseSchema = z.strictObject({
  data: z.array(exerciseDtoSchema),
  meta: z.strictObject({
    limit: z.number().int().min(1).max(100),
    nextCursor: z.string().nullable(),
    hasMore: z.boolean(),
  }),
});

export type ExerciseInput = z.infer<typeof exerciseInputSchema>;
export type ExercisePatch = z.infer<typeof exercisePatchSchema>;
export type ExerciseDto = z.infer<typeof exerciseDtoSchema>;
export type ExerciseFilters = z.infer<typeof exerciseFiltersSchema>;
export type ExerciseQuery = z.infer<typeof exerciseQuerySchema>;
export type ExerciseListResponse = z.infer<typeof exerciseListResponseSchema>;
