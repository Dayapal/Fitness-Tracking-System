import { createHash } from "node:crypto";
import { exerciseInputSchema, objectIdSchema } from "@repmetrics/shared";
import type {
  ExerciseInput,
  ExerciseListResponse,
  ExercisePatch,
  ExerciseQuery,
  ExerciseDto,
} from "@repmetrics/shared";
import mongoose, { Types } from "mongoose";
import type { Connection, QueryFilter } from "mongoose";
import { z } from "zod";
import { requireOwnerWrite } from "../auth/evidence.ts";
import { ApiError } from "../http-error.ts";
import { validateInput } from "../http-input.ts";
import { initializeExerciseModel, normalizeExerciseName } from "./model.ts";
import type { ExerciseRecord } from "./model.ts";

const cursorSchema = z.strictObject({
  v: z.literal(1),
  name: z.string().min(1),
  id: objectIdSchema,
  scope: z.string().regex(/^[a-f0-9]{64}$/),
});
type ExerciseFilter = QueryFilter<ExerciseRecord>;

function readCursor(cursor: string, scope: string) {
  const invalid = () =>
    new ApiError(400, "INVALID_CURSOR", "Start a new search to use these filters.");
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw invalid();
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw invalid();
  }
  const result = cursorSchema.safeParse(value);
  if (!result.success || result.data.scope !== scope) throw invalid();
  return result.data;
}

function fields(record: ExerciseRecord): ExerciseInput {
  return {
    name: record.name,
    primaryMuscle: record.primaryMuscle,
    secondaryMuscles: record.secondaryMuscles,
    equipment: record.equipment,
    category: record.category,
    difficulty: record.difficulty,
    instructions: record.instructions,
    measurementType: record.measurementType,
  };
}

export function serializeExercise(record: ExerciseRecord): ExerciseDto {
  return { ...fields(record), id: record._id.toHexString(), isCustom: record.ownerId != null };
}

function missingExercise() {
  return new ApiError(404, "EXERCISE_NOT_FOUND", "This exercise could not be found.");
}

function handleWriteError(error: unknown): never {
  if (
    error instanceof mongoose.Error.VersionError ||
    error instanceof mongoose.Error.DocumentNotFoundError
  ) {
    throw new ApiError(409, "EXERCISE_CONFLICT", "This exercise changed. Reload it and try again.");
  }
  if (error && typeof error === "object" && "code" in error && error.code === 11000) {
    throw new ApiError(
      409,
      "EXERCISE_NAME_CONFLICT",
      "You already have a custom exercise with this name.",
    );
  }
  throw error;
}

export async function createExerciseService(connection: Connection) {
  const Exercise = await initializeExerciseModel(connection);

  async function list(ownerId: string, query: ExerciseQuery): Promise<ExerciseListResponse> {
    const {
      q,
      muscle,
      equipment,
      category,
      difficulty,
      measurementType,
      scope = "all",
      cursor,
      limit,
    } = query;
    const name = normalizeExerciseName(q ?? "");
    const owner = new Types.ObjectId(ownerId);
    const owners = scope === "catalog" ? [null] : scope === "custom" ? [owner] : [null, owner];
    const fingerprint = createHash("sha256")
      .update(
        JSON.stringify({
          ownerId,
          name,
          muscle,
          equipment,
          category,
          difficulty,
          measurementType,
          scope,
        }),
      )
      .digest("hex");
    const filters: ExerciseFilter[] = [
      {
        ownerId: { $in: owners },
        archivedAt: null,
        ...(equipment ? { equipment } : {}),
        ...(category ? { category } : {}),
        ...(difficulty ? { difficulty } : {}),
        ...(measurementType ? { measurementType } : {}),
      },
    ];
    if (name)
      filters.push({ normalizedName: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) });
    if (muscle) filters.push({ $or: [{ primaryMuscle: muscle }, { secondaryMuscles: muscle }] });
    if (cursor !== undefined) {
      const after = readCursor(cursor, fingerprint);
      filters.push({
        $or: [
          { normalizedName: { $gt: after.name } },
          { normalizedName: after.name, _id: { $gt: new Types.ObjectId(after.id) } },
        ],
      });
    }

    const records = await Exercise.find({ $and: filters })
      .sort({ normalizedName: 1, _id: 1 })
      .limit(limit + 1)
      .maxTimeMS(3000)
      .lean();
    const page = records.slice(0, limit);
    const last = page.at(-1);
    const nextCursor =
      records.length > limit && last
        ? Buffer.from(
            JSON.stringify({
              v: 1,
              name: last.normalizedName,
              id: last._id.toHexString(),
              scope: fingerprint,
            }),
          ).toString("base64url")
        : null;
    return {
      data: page.map(serializeExercise),
      meta: { limit, nextCursor, hasMore: nextCursor !== null },
    };
  }

  async function get(ownerId: string, id: string) {
    const record = await Exercise.findOne({
      _id: id,
      archivedAt: null,
      ownerId: { $in: [null, new Types.ObjectId(ownerId)] },
    }).lean();
    if (!record) throw missingExercise();
    return serializeExercise(record);
  }

  async function create(ownerId: string, exercise: ExerciseInput) {
    try {
      return await connection.transaction(async (session) => {
        await requireOwnerWrite(connection, ownerId, session);
        const record = await new Exercise({
          ...exercise,
          ownerId,
          normalizedName: normalizeExerciseName(exercise.name),
        }).save({ session });
        return serializeExercise(record);
      });
    } catch (error) {
      handleWriteError(error);
    }
  }

  async function denyUnavailableEdit(id: string): Promise<never> {
    if (await Exercise.exists({ _id: id, ownerId: null, archivedAt: null })) {
      throw new ApiError(403, "CATALOG_READ_ONLY", "Catalog exercises are read-only.");
    }
    throw missingExercise();
  }

  async function update(ownerId: string, id: string, patch: ExercisePatch) {
    try {
      return await connection.transaction(async (session) => {
        await requireOwnerWrite(connection, ownerId, session);
        const record = await Exercise.findOne({ _id: id, ownerId, archivedAt: null }).session(
          session,
        );
        if (!record) return denyUnavailableEdit(id);
        if (
          record.usedInWorkout &&
          patch.measurementType &&
          patch.measurementType !== record.measurementType
        )
          throw new ApiError(
            409,
            "EXERCISE_MEASUREMENT_LOCKED",
            "This exercise's measurement type is used by a saved workout.",
          );
        const exercise = validateInput({ ...fields(record), ...patch }, exerciseInputSchema);
        record.set({ ...exercise, normalizedName: normalizeExerciseName(exercise.name) });
        return serializeExercise(await record.save({ session }));
      });
    } catch (error) {
      handleWriteError(error);
    }
  }

  async function archive(ownerId: string, id: string) {
    await connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const result = await Exercise.updateOne(
        { _id: id, ownerId, archivedAt: null },
        { $set: { archivedAt: new Date() }, $inc: { __v: 1 } },
        { session },
      );
      if (result.matchedCount === 0) await denyUnavailableEdit(id);
    });
  }

  return { list, get, create, update, archive };
}

export type ExerciseService = Awaited<ReturnType<typeof createExerciseService>>;
