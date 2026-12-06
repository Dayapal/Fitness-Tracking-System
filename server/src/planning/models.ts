import { achievementKinds, goalTypes } from "@repmetrics/shared/planning";
import { exerciseMeasurements } from "@repmetrics/shared";
import { Schema } from "mongoose";
import type { Connection, Types } from "mongoose";
import type { Achievement, Goal, Template, TemplateSet } from "@repmetrics/shared/planning";

export type StoredTemplateEntry = Omit<
  Template["exercises"][number],
  "exerciseId" | "available"
> & { exerciseId: Types.ObjectId };
export type TemplateRow = {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  normalizedName: string;
  folder: string;
  normalizedFolder: string;
  notes: string;
  revision: number;
  exercises: StoredTemplateEntry[];
  updatedAt: Date;
};
export type GoalRow = {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  name: string;
  type: Goal["type"];
  target: number;
  exerciseId?: Types.ObjectId;
  exerciseName?: string;
  timezone: string;
  windowStart: string;
  windowEndExclusive: string;
  archivedAt: Date | null;
  createdAt: Date;
};
export type AwardRow = Omit<Achievement, "id" | "earnedAt"> & {
  _id: Types.ObjectId;
  ownerId: Types.ObjectId;
  earnedAt: Date;
  evidenceRevision: number;
};

const defaultSet = new Schema<TemplateSet>(
  {
    reps: Number,
    loadGrams: Number,
    assistanceGrams: Number,
    seconds: Number,
    restSeconds: Number,
  },
  { _id: false },
);
const templateEntry = new Schema<StoredTemplateEntry>(
  {
    exerciseId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    measurementType: { type: String, enum: exerciseMeasurements, required: true },
    sets: { type: [defaultSet], required: true },
  },
  { _id: false },
);
const templateSchema = new Schema<TemplateRow>(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    normalizedName: { type: String, required: true },
    folder: { type: String, default: "" },
    normalizedFolder: { type: String, default: "" },
    notes: { type: String, default: "" },
    revision: { type: Number, default: 0, min: 0 },
    exercises: { type: [templateEntry], required: true },
  },
  { collection: "templates", timestamps: true },
);
templateSchema.index({ ownerId: 1, normalizedName: 1, _id: 1 });
templateSchema.index({ ownerId: 1, normalizedFolder: 1, normalizedName: 1, _id: 1 });
templateSchema.index({ ownerId: 1, "exercises.exerciseId": 1 });

const goalSchema = new Schema<GoalRow>(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    name: { type: String, required: true },
    type: { type: String, enum: goalTypes, required: true },
    target: { type: Number, required: true },
    exerciseId: Schema.Types.ObjectId,
    exerciseName: String,
    timezone: { type: String, required: true },
    windowStart: { type: String, required: true },
    windowEndExclusive: { type: String, required: true },
    archivedAt: { type: Date, default: null },
  },
  { collection: "goals", timestamps: true },
);
goalSchema.index({ ownerId: 1, createdAt: -1, _id: -1 });

const awardEvidence = new Schema<Achievement["evidence"]>(
  {
    workoutId: { type: String, required: true },
    exerciseId: String,
    goalId: String,
    setId: String,
    recordKind: String,
    streakDays: Number,
  },
  { _id: false },
);
const awardSchema = new Schema<AwardRow>(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    kind: { type: String, required: true, enum: achievementKinds },
    achievementKey: { type: String, required: true },
    name: { type: String, required: true },
    earnedAt: { type: Date, required: true },
    evidence: { type: awardEvidence, required: true },
    evidenceRevision: { type: Number, required: true },
  },
  { collection: "achievements" },
);
awardSchema.index({ ownerId: 1, achievementKey: 1 }, { unique: true });
awardSchema.index({ ownerId: 1, earnedAt: -1, _id: -1 });
awardSchema.index({ ownerId: 1, kind: 1, earnedAt: -1, _id: -1 });

export async function initializePlanningModels(connection: Connection) {
  const Template = connection.model("Template", templateSchema);
  const Goal = connection.model("Goal", goalSchema);
  const Award = connection.model("Achievement", awardSchema);
  for (const model of [Template, Goal, Award]) {
    await model.createCollection();
    await model.createIndexes();
  }
  return { Template, Goal, Award };
}
export type PlanningModels = Awaited<ReturnType<typeof initializePlanningModels>>;
