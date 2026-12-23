import { exerciseQuerySchema, yogaRoutineQuerySchema, yogaRoutineSchema } from "@repmetrics/shared";
import type { YogaRoutine, YogaRoutineQuery } from "@repmetrics/shared";
import { Router } from "express";
import { Schema } from "mongoose";
import type { Connection, InferSchemaType } from "mongoose";
import { z } from "zod";
import { requireUser } from "../auth/access.ts";
import type { AuthService } from "../auth/service.ts";
import { initializeExerciseModel } from "../exercises/model.ts";
import type { ExerciseService } from "../exercises/service.ts";
import { ApiError } from "../http-error.ts";
import { validateInput } from "../http-input.ts";
import { yogaRoutinesCatalog } from "./routines-catalog.ts";

const stepSchema = new Schema(
  {
    poseKey: { type: String, required: true, maxlength: 100 },
    title: { type: String, required: true, maxlength: 100 },
    sanskritName: { type: String, maxlength: 100 },
    durationSeconds: { type: Number, required: true, min: 10, max: 900 },
    sides: { type: String, enum: ["both", "each"] },
    transition: { type: String, required: true, maxlength: 200 },
    cue: { type: String, required: true, maxlength: 260 },
    breathCue: { type: String, maxlength: 180 },
  } as const,
  { _id: false },
);

const routineSchema = new Schema(
  {
    routineKey: { type: String, required: true, unique: true, maxlength: 100 },
    name: { type: String, required: true, maxlength: 100 },
    category: { type: String, required: true, maxlength: 40 },
    difficulty: { type: String, enum: ["beginner", "intermediate", "advanced"], required: true },
    totalMinutes: { type: Number, required: true, min: 3, max: 90 },
    description: { type: String, required: true, maxlength: 400 },
    focusAreas: [{ type: String, required: true, maxlength: 60 }],
    precautions: [{ type: String, required: true, maxlength: 240 }],
    steps: { type: [stepSchema], required: true },
  } as const,
  { collection: "yogaRoutines", timestamps: true },
);

type RoutineDoc = InferSchemaType<typeof routineSchema>;

const keyParamSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

function serializeRoutine(doc: RoutineDoc, exerciseIds?: Map<string, string>): YogaRoutine {
  return yogaRoutineSchema.parse({
    routineKey: doc.routineKey,
    name: doc.name,
    category: doc.category,
    difficulty: doc.difficulty,
    totalMinutes: doc.totalMinutes,
    description: doc.description,
    focusAreas: [...doc.focusAreas],
    precautions: [...doc.precautions],
    steps: doc.steps.map((step) => {
      const exerciseId = exerciseIds?.get(step.poseKey);
      return {
        poseKey: step.poseKey,
        title: step.title,
        ...(step.sanskritName ? { sanskritName: step.sanskritName } : {}),
        durationSeconds: step.durationSeconds,
        ...(step.sides ? { sides: step.sides } : {}),
        transition: step.transition,
        cue: step.cue,
        ...(step.breathCue ? { breathCue: step.breathCue } : {}),
        ...(exerciseId ? { exerciseId } : {}),
      };
    }),
  });
}

export async function importYogaRoutines(connection: Connection) {
  const Routine = connection.model("YogaRoutine", routineSchema);
  await Routine.createCollection();
  await Routine.createIndexes();
  const operations = yogaRoutinesCatalog.map((raw) => {
    const routine = yogaRoutineSchema.parse(raw);
    return {
      updateOne: {
        filter: { routineKey: routine.routineKey },
        update: { $set: routine },
        upsert: true,
      },
    };
  });
  const result = await Routine.bulkWrite(operations);
  return { total: yogaRoutinesCatalog.length, inserted: result.upsertedCount };
}

export async function createYogaService(connection: Connection) {
  const Routine = connection.model("YogaRoutine", routineSchema);
  await Routine.createCollection();
  await Routine.createIndexes();
  const Exercise = await initializeExerciseModel(connection);

  async function resolvePoseIds(keys: string[]) {
    const unique = [...new Set(keys)];
    if (!unique.length) return new Map<string, string>();
    const docs = await Exercise.find(
      { catalogKey: { $in: unique }, ownerId: null, archivedAt: null },
      { _id: 1, catalogKey: 1 },
    ).lean();
    return new Map(
      docs
        .filter(
          (doc): doc is typeof doc & { catalogKey: string } => typeof doc.catalogKey === "string",
        )
        .map((doc) => [doc.catalogKey, doc._id.toHexString()]),
    );
  }

  async function listRoutines(query: YogaRoutineQuery): Promise<YogaRoutine[]> {
    const filter: Record<string, unknown> = {};
    if (query.category) filter.category = query.category;
    if (query.difficulty) filter.difficulty = query.difficulty;
    const docs = await Routine.find(filter).sort({ totalMinutes: 1, name: 1 }).lean();
    const source = docs.length
      ? docs
      : yogaRoutinesCatalog.filter(
          (item) =>
            (!query.category || item.category === query.category) &&
            (!query.difficulty || item.difficulty === query.difficulty),
        );
    const poseIds = await resolvePoseIds(
      source.flatMap((doc) => doc.steps.map((step) => step.poseKey)),
    );
    return source.map((doc) => serializeRoutine(doc as RoutineDoc, poseIds));
  }

  async function getRoutine(routineKey: string): Promise<YogaRoutine> {
    const doc = await Routine.findOne({ routineKey }).lean();
    const source = doc ?? yogaRoutinesCatalog.find((item) => item.routineKey === routineKey);
    if (!source)
      throw new ApiError(404, "ROUTINE_NOT_FOUND", "This yoga routine could not be found.");
    const poseIds = await resolvePoseIds(source.steps.map((step) => step.poseKey));
    return serializeRoutine(source as RoutineDoc, poseIds);
  }

  return { listRoutines, getRoutine };
}

export type YogaService = Awaited<ReturnType<typeof createYogaService>>;

export function createYogaRoutes(
  yoga: YogaService | undefined,
  exercises: ExerciseService | undefined,
  auth: AuthService | undefined,
) {
  const router = Router();
  const requireAccount = requireUser(auth);

  router.get("/yoga/poses", requireAccount, async (request, response) => {
    if (!exercises)
      throw new ApiError(503, "YOGA_LIBRARY_UNAVAILABLE", "The yoga library is unavailable.");
    const query = validateInput(request.query, exerciseQuerySchema);
    response.json(await exercises.list(response.locals.user.id, { ...query, library: "yoga" }));
  });

  router.get("/yoga/routines", requireAccount, async (request, response) => {
    if (!yoga)
      throw new ApiError(503, "YOGA_LIBRARY_UNAVAILABLE", "The yoga library is unavailable.");
    const query = validateInput(request.query, yogaRoutineQuerySchema);
    response.json({ data: await yoga.listRoutines(query) });
  });

  router.get("/yoga/routines/:routineKey", requireAccount, async (request, response) => {
    if (!yoga)
      throw new ApiError(503, "YOGA_LIBRARY_UNAVAILABLE", "The yoga library is unavailable.");
    const routineKey = validateInput(request.params.routineKey, keyParamSchema);
    response.json({ data: await yoga.getRoutine(routineKey) });
  });

  return router;
}
