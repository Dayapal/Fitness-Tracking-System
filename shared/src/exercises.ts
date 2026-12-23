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
  "smith_machine",
  "medicine_ball",
  "suspension_trainer",
  "exercise_ball",
] as const;
export const exerciseCategories = ["compound", "isolation", "stability"] as const;
export const exerciseDifficulties = ["beginner", "intermediate", "advanced"] as const;
export const exerciseMeasurements = ["weighted", "bodyweight", "assisted", "timed"] as const;
export const exerciseScopes = ["all", "catalog", "custom"] as const;
export const exerciseLibraries = ["bodyweight", "gym", "yoga"] as const;
export const trainingTypes = [
  "strength",
  "hypertrophy",
  "endurance",
  "mobility",
  "flexibility",
  "cardio",
  "mindfulness",
  "breathing",
] as const;
export const movementPatterns = [
  "push",
  "pull",
  "hinge",
  "squat",
  "lunge",
  "carry",
  "core",
  "rotation",
  "locomotion",
  "balance",
  "backbend",
  "forward_bend",
  "inversion",
  "breathwork",
  "stretch",
] as const;
export const flexibilityLevels = ["low", "moderate", "high"] as const;
export const mediaStages = ["setup", "execution", "finish", "alignment", "mistake"] as const;
export const mediaSourceTypes = ["generated", "open_license", "external"] as const;
export const exerciseSorts = ["name", "difficulty", "muscle", "newest"] as const;

const muscleSchema = z.enum(muscles);
const equipmentSchema = z.enum(equipmentOptions);
const unique = (values: string[]) => new Set(values).size === values.length;
const singleLine = (value: string) =>
  [...value].every((character) => {
    const code = character.charCodeAt(0);
    return code >= 32 && code !== 127;
  });
const safeMediaUrl = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => {
    if (value.startsWith("/") && !value.startsWith("//")) return !value.includes("\\");
    try {
      const url = new URL(value);
      return url.protocol === "https:";
    } catch {
      return false;
    }
  }, "Use an HTTPS URL or a same-origin path.");
const safeHttpsUrl = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => {
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Use a valid HTTPS URL.");

export const exerciseMistakeSchema = z.strictObject({
  title: z.string().trim().min(2).max(120),
  correction: z.string().trim().min(2).max(320),
});

export const exerciseMediaSchema = z.strictObject({
  type: z.literal("image"),
  stage: z.enum(mediaStages),
  url: safeMediaUrl,
  thumbnailUrl: safeMediaUrl.optional(),
  alt: z.string().trim().min(4).max(200),
  sourceUrl: safeMediaUrl,
  sourceType: z.enum(mediaSourceTypes).optional(),
  attribution: z.string().trim().min(2).max(160),
  license: z.string().trim().min(2).max(100),
  verified: z.boolean(),
});

export const exerciseVideoSchema = z.strictObject({
  title: z.string().trim().min(2).max(140),
  channelName: z.string().trim().min(2).max(100),
  provider: z.literal("youtube"),
  videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/, "Use a valid 11-character YouTube video ID."),
  sourceUrl: safeHttpsUrl,
  durationSeconds: z.int().min(5).max(7200).optional(),
  verified: z.boolean(),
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
  slug: z
    .string()
    .trim()
    .min(2)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .optional(),
  library: z.enum(exerciseLibraries).optional(),
  trainingType: z.enum(trainingTypes).optional(),
  movementPattern: z.enum(movementPatterns).optional(),
  sanskritName: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().min(4).max(600).optional(),
  benefits: z.array(z.string().trim().min(2).max(240)).max(8).optional(),
  breathing: z.string().trim().min(2).max(320).optional(),
  alignment: z.array(z.string().trim().min(2).max(240)).max(8).optional(),
  commonMistakes: z.array(exerciseMistakeSchema).max(8).optional(),
  safetyNotes: z.array(z.string().trim().min(2).max(280)).max(8).optional(),
  modifications: z.array(z.string().trim().min(2).max(240)).max(6).optional(),
  progressions: z.array(z.string().trim().min(2).max(240)).max(6).optional(),
  counterposes: z.array(z.string().trim().min(2).max(120)).max(6).optional(),
  flexibilityLevel: z.enum(flexibilityLevels).optional(),
  holdSecondsDefault: z.int().min(5).max(3600).optional(),
  media: z.array(exerciseMediaSchema).max(8).optional(),
  videos: z.array(exerciseVideoSchema).max(4).optional(),
  isPublished: z.boolean().optional(),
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
  library: z.enum(exerciseLibraries).optional(),
  trainingType: z.enum(trainingTypes).optional(),
  movementPattern: z.enum(movementPatterns).optional(),
  sort: z.enum(exerciseSorts).optional(),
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

export function inferExerciseLibrary(exercise: {
  library?: (typeof exerciseLibraries)[number] | undefined;
  equipment: readonly string[];
}): (typeof exerciseLibraries)[number] {
  if (exercise.library) return exercise.library;
  return exercise.equipment.length === 1 && exercise.equipment[0] === "none" ? "bodyweight" : "gym";
}

export function getExerciseVideoButtonLabel(exercise: {
  library?: (typeof exerciseLibraries)[number] | undefined;
  equipment: readonly string[];
}): string {
  return inferExerciseLibrary(exercise) === "yoga"
    ? "Watch Yoga Demonstration on YouTube"
    : "Watch Exercise Video on YouTube";
}

export function getExerciseVideoSearchUrl(exercise: {
  name: string;
  sanskritName?: string | undefined;
  library?: (typeof exerciseLibraries)[number] | undefined;
  equipment: readonly string[];
  movementPattern?: (typeof movementPatterns)[number] | undefined;
}): string {
  const library = inferExerciseLibrary(exercise);
  const query =
    library === "yoga"
      ? exercise.movementPattern === "breathwork"
        ? `${exercise.name} pranayama breathing tutorial`
        : `${exercise.name}${exercise.sanskritName ? ` ${exercise.sanskritName}` : ""} yoga tutorial`
      : `${exercise.name} proper form technique`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim())}`;
}

export function getRecommendedPrescription(exercise: {
  measurementType: (typeof exerciseMeasurements)[number];
  category: (typeof exerciseCategories)[number];
  difficulty: (typeof exerciseDifficulties)[number];
  library?: (typeof exerciseLibraries)[number] | undefined;
  equipment: readonly string[];
  holdSecondsDefault?: number | undefined;
  movementPattern?: (typeof movementPatterns)[number] | undefined;
}): { sets: string; target: string; rest: string } {
  const library = inferExerciseLibrary(exercise);
  if (library === "yoga") {
    const seconds = exercise.holdSecondsDefault ?? 45;
    if (exercise.movementPattern === "breathwork") {
      return {
        sets: "1–2 rounds",
        target: `${seconds}–${seconds * 2} sec`,
        rest: "30 sec calm breath",
      };
    }
    return { sets: "1–3 rounds", target: `${seconds} sec hold`, rest: "15–30 sec reset" };
  }
  if (exercise.measurementType === "timed") {
    const target =
      exercise.difficulty === "beginner"
        ? "20–30 sec"
        : exercise.difficulty === "intermediate"
          ? "30–45 sec"
          : "45–60 sec";
    return { sets: "3 sets", target, rest: "45–60 sec" };
  }
  if (exercise.category === "compound") {
    if (exercise.difficulty === "beginner")
      return { sets: "2–3 sets", target: "8–12 reps", rest: "60–90 sec" };
    if (exercise.difficulty === "intermediate")
      return { sets: "3–4 sets", target: "6–10 reps", rest: "90–120 sec" };
    return { sets: "3–5 sets", target: "5–8 reps", rest: "120–180 sec" };
  }
  if (exercise.category === "stability") {
    return { sets: "2–3 sets", target: "8–12 reps / side", rest: "45–60 sec" };
  }
  return { sets: "3 sets", target: "10–15 reps", rest: "45–75 sec" };
}

export type ExerciseInput = z.infer<typeof exerciseInputSchema>;
export type ExercisePatch = z.infer<typeof exercisePatchSchema>;
export type ExerciseDto = z.infer<typeof exerciseDtoSchema>;
export type ExerciseMedia = z.infer<typeof exerciseMediaSchema>;
export type ExerciseMediaSourceType = (typeof mediaSourceTypes)[number];
export type ExerciseVideo = z.infer<typeof exerciseVideoSchema>;
export type ExerciseMistake = z.infer<typeof exerciseMistakeSchema>;
export type ExerciseLibraryType = (typeof exerciseLibraries)[number];
export type ExerciseTrainingType = (typeof trainingTypes)[number];
export type ExerciseMovementPattern = (typeof movementPatterns)[number];
export type ExerciseSort = (typeof exerciseSorts)[number];
export type ExerciseFilters = z.infer<typeof exerciseFiltersSchema>;
export type ExerciseQuery = z.infer<typeof exerciseQuerySchema>;
export type ExerciseListResponse = z.infer<typeof exerciseListResponseSchema>;
