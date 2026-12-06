import {
  equipmentOptions,
  exerciseCategories,
  exerciseDifficulties,
  exerciseMeasurements,
  muscles,
} from "@repmetrics/shared";
import { Schema } from "mongoose";
import type { Connection, InferSchemaType, Types } from "mongoose";

const exerciseSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, default: null },
    catalogKey: { type: String, maxlength: 100, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedName: { type: String, required: true },
    primaryMuscle: { type: String, enum: muscles, required: true },
    secondaryMuscles: [{ type: String, enum: muscles, required: true }],
    equipment: [{ type: String, enum: equipmentOptions, required: true }],
    category: { type: String, enum: exerciseCategories, required: true },
    difficulty: { type: String, enum: exerciseDifficulties, required: true },
    instructions: [{ type: String, required: true, trim: true, maxlength: 280 }],
    measurementType: { type: String, enum: exerciseMeasurements, required: true },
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
