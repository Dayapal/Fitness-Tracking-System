import { exerciseMeasurements, muscles } from "@repmetrics/shared";
import { setSides, workoutLimits, workoutTypes } from "@repmetrics/shared/workouts";
import { Schema } from "mongoose";
import type { Connection, InferSchemaType, Types } from "mongoose";

const setSchema = new Schema(
  {
    setId: { type: String, required: true },
    completed: { type: Boolean, required: true },
    reps: { type: Number, min: 1, max: 1000 },
    loadGrams: { type: Number, min: 1, max: 1_000_000 },
    assistanceGrams: { type: Number, min: 0, max: 1_000_000 },
    seconds: { type: Number, min: 1, max: 86400 },
    restSeconds: { type: Number, min: 0, max: 3600 },
    rpe: { type: Number, min: 1, max: 10 },
    side: { type: String, enum: setSides },
  } as const,
  { _id: false },
);

const snapshotSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 80 },
    measurementType: { type: String, enum: exerciseMeasurements, required: true },
    primaryMuscle: { type: String, enum: muscles, required: true },
    secondaryMuscles: [{ type: String, enum: muscles, required: true }],
  } as const,
  { _id: false },
);

const entrySchema = new Schema(
  {
    entryId: { type: String, required: true },
    exerciseId: { type: Schema.Types.ObjectId, required: true },
    snapshot: { type: snapshotSchema, required: true },
    sets: { type: [setSchema], required: true },
  } as const,
  { _id: false },
);

const workoutSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    status: { type: String, required: true, enum: ["draft", "completed"] },
    revision: { type: Number, required: true, min: 0, default: 0 },
    title: { type: String, required: true, maxlength: 120 },
    titleSearch: { type: String, required: true },
    workoutType: { type: String, enum: workoutTypes },
    notes: { type: String, maxlength: 2000, default: "" },
    startedAt: { type: Date, required: true },
    completedAt: { type: Date, default: null },
    durationSeconds: { type: Number, default: null, min: 0, max: workoutLimits.durationSeconds },
    exercises: { type: [entrySchema], required: true, default: [] },
  } as const,
  { collection: "workouts", timestamps: true },
);
workoutSchema.index({ ownerId: 1 }, { unique: true, partialFilterExpression: { status: "draft" } });
workoutSchema.index({ ownerId: 1, status: 1, completedAt: -1, _id: -1 });
workoutSchema.index({ ownerId: 1, status: 1, "exercises.exerciseId": 1, completedAt: -1, _id: -1 });

const receiptSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    key: { type: String, required: true },
    operation: {
      type: String,
      required: true,
      enum: ["create", "complete", "duplicate", "templateStart"],
    },
    digest: { type: String, required: true },
    workoutId: { type: Schema.Types.ObjectId, required: true },
    revision: { type: Number, required: true, min: 0 },
    expiresAt: { type: Date, required: true },
  } as const,
  { collection: "idempotencyReceipts", timestamps: true },
);
receiptSchema.index({ ownerId: 1, key: 1 }, { unique: true });
receiptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type WorkoutRecord = InferSchemaType<typeof workoutSchema> & { _id: Types.ObjectId };
export type WorkoutReceipt = InferSchemaType<typeof receiptSchema>;

export async function initializeWorkoutModels(connection: Connection) {
  const Workout = connection.model("Workout", workoutSchema);
  const Receipt = connection.model("WorkoutReceipt", receiptSchema);
  for (const model of [Workout, Receipt]) {
    await model.createCollection();
    await model.createIndexes();
  }
  return { Workout, Receipt };
}
