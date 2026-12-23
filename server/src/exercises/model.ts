import {
  equipmentOptions,
  exerciseCategories,
  exerciseDifficulties,
  exerciseLibraries,
  exerciseMeasurements,
  flexibilityLevels,
  mediaSourceTypes,
  mediaStages,
  movementPatterns,
  muscles,
  trainingTypes,
} from "@repmetrics/shared";
import { Schema } from "mongoose";
import type { Connection, InferSchemaType, Types } from "mongoose";

const mistakeSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    correction: { type: String, required: true, trim: true, maxlength: 320 },
  } as const,
  { _id: false },
);

const mediaSchema = new Schema(
  {
    type: { type: String, enum: ["image"], required: true },
    stage: { type: String, enum: mediaStages, required: true },
    url: { type: String, required: true, trim: true, maxlength: 500 },
    thumbnailUrl: { type: String, trim: true, maxlength: 500 },
    alt: { type: String, required: true, trim: true, maxlength: 200 },
    sourceUrl: { type: String, required: true, trim: true, maxlength: 500 },
    sourceType: { type: String, enum: mediaSourceTypes },
    attribution: { type: String, required: true, trim: true, maxlength: 160 },
    license: { type: String, required: true, trim: true, maxlength: 100 },
    verified: { type: Boolean, required: true, default: false },
  } as const,
  { _id: false },
);

const videoSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 140 },
    channelName: { type: String, required: true, trim: true, maxlength: 100 },
    provider: { type: String, enum: ["youtube"], required: true },
    videoId: { type: String, required: true, match: /^[A-Za-z0-9_-]{11}$/ },
    sourceUrl: { type: String, required: true, trim: true, maxlength: 500 },
    durationSeconds: { type: Number, min: 5, max: 7200 },
    verified: { type: Boolean, required: true, default: false },
  } as const,
  { _id: false },
);

const exerciseSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, default: null },
    catalogKey: { type: String, maxlength: 100, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    slug: { type: String, maxlength: 100, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedName: { type: String, required: true },
    primaryMuscle: { type: String, enum: muscles, required: true },
    secondaryMuscles: [{ type: String, enum: muscles, required: true }],
    equipment: [{ type: String, enum: equipmentOptions, required: true }],
    category: { type: String, enum: exerciseCategories, required: true },
    difficulty: { type: String, enum: exerciseDifficulties, required: true },
    instructions: [{ type: String, required: true, trim: true, maxlength: 280 }],
    measurementType: { type: String, enum: exerciseMeasurements, required: true },
    library: { type: String, enum: exerciseLibraries },
    trainingType: { type: String, enum: trainingTypes },
    movementPattern: { type: String, enum: movementPatterns },
    sanskritName: { type: String, trim: true, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 600 },
    benefits: { type: [String], default: undefined },
    breathing: { type: String, trim: true, maxlength: 320 },
    alignment: { type: [String], default: undefined },
    commonMistakes: { type: [mistakeSchema], default: undefined },
    safetyNotes: { type: [String], default: undefined },
    modifications: { type: [String], default: undefined },
    progressions: { type: [String], default: undefined },
    counterposes: { type: [String], default: undefined },
    flexibilityLevel: { type: String, enum: flexibilityLevels },
    holdSecondsDefault: { type: Number, min: 5, max: 3600 },
    media: { type: [mediaSchema], default: undefined },
    videos: { type: [videoSchema], default: undefined },
    isPublished: { type: Boolean, default: true },
    archivedAt: { type: Date, default: null },
    usedInWorkout: { type: Boolean, default: false },
  } as const,
  { collection: "exercises", timestamps: true, optimisticConcurrency: true },
);

exerciseSchema.index(
  { catalogKey: 1 },
  { unique: true, partialFilterExpression: { catalogKey: { $type: "string" } } },
);
exerciseSchema.index(
  { ownerId: 1, normalizedName: 1 },
  { unique: true, partialFilterExpression: { archivedAt: null } },
);
exerciseSchema.index({ ownerId: 1, archivedAt: 1, normalizedName: 1, _id: 1 });
exerciseSchema.index({ ownerId: 1, archivedAt: 1, library: 1, normalizedName: 1, _id: 1 });
exerciseSchema.index(
  { ownerId: 1, archivedAt: 1, slug: 1 },
  { partialFilterExpression: { slug: { $type: "string" } } },
);

export type ExerciseRecord = InferSchemaType<typeof exerciseSchema> & { _id: Types.ObjectId };

export async function initializeExerciseModel(connection: Connection) {
  const Exercise = connection.model("Exercise", exerciseSchema);
  await Exercise.createCollection();
  await Exercise.createIndexes();
  return Exercise;
}

export function normalizeExerciseName(name: string) {
  return name.normalize("NFC").trim().replace(/\s+/g, " ").toLowerCase();
}
