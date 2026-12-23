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
  sortValue: z.string().optional(),
  id: objectIdSchema,
  scope: z.string().regex(/^[a-f0-9]{64}$/),
});
type ExerciseFilter = QueryFilter<ExerciseRecord>;

const difficultyRank: Record<ExerciseRecord["difficulty"], number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
};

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
  const base: ExerciseInput = {
    name: record.name,
    primaryMuscle: record.primaryMuscle,
    secondaryMuscles: record.secondaryMuscles,
    equipment: record.equipment,
    category: record.category,
    difficulty: record.difficulty,
    instructions: record.instructions,
    measurementType: record.measurementType,
  };
  if (record.slug != null) base.slug = record.slug;
  if (record.library != null) base.library = record.library;
  if (record.trainingType != null) base.trainingType = record.trainingType;
  if (record.movementPattern != null) base.movementPattern = record.movementPattern;
  if (record.sanskritName != null) base.sanskritName = record.sanskritName;
  if (record.description != null) base.description = record.description;
  if (record.benefits?.length) base.benefits = [...record.benefits];
  if (record.breathing != null) base.breathing = record.breathing;
  if (record.alignment?.length) base.alignment = [...record.alignment];
  if (record.commonMistakes?.length)
    base.commonMistakes = record.commonMistakes.map(({ title, correction }) => ({
      title,
      correction,
    }));
  if (record.safetyNotes?.length) base.safetyNotes = [...record.safetyNotes];
  if (record.modifications?.length) base.modifications = [...record.modifications];
  if (record.progressions?.length) base.progressions = [...record.progressions];
  if (record.counterposes?.length) base.counterposes = [...record.counterposes];
  if (record.flexibilityLevel != null) base.flexibilityLevel = record.flexibilityLevel;
  if (record.holdSecondsDefault != null) base.holdSecondsDefault = record.holdSecondsDefault;
  if (record.media?.length)
    base.media = record.media.map(
      ({
        type,
        stage,
        url,
        thumbnailUrl,
        alt,
        sourceUrl,
        sourceType,
        attribution,
        license,
        verified,
      }) => ({
        type,
        stage,
        url,
        ...(thumbnailUrl != null ? { thumbnailUrl } : {}),
        alt,
        sourceUrl,
        ...(sourceType != null ? { sourceType } : {}),
        attribution,
        license,
        verified,
      }),
    );
  if (record.videos?.length)
    base.videos = record.videos.map(
      ({ title, channelName, provider, videoId, sourceUrl, durationSeconds, verified }) => ({
        title,
        channelName,
        provider,
        videoId,
        sourceUrl,
        ...(durationSeconds != null ? { durationSeconds } : {}),
        verified,
      }),
    );
  if (record.isPublished === false) base.isPublished = false;
  return base;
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
      library,
      trainingType,
      movementPattern,
      sort = "name",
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
          ...(library ? { library } : {}),
          ...(trainingType ? { trainingType } : {}),
          ...(movementPattern ? { movementPattern } : {}),
          ...(sort !== "name" ? { sort } : {}),
        }),
      )
      .digest("hex");
    const filters: ExerciseFilter[] = [
      {
        ownerId: { $in: owners },
        archivedAt: null,
        isPublished: { $ne: false },
        ...(equipment ? { equipment } : {}),
        ...(category ? { category } : {}),
        ...(difficulty ? { difficulty } : {}),
        ...(measurementType ? { measurementType } : {}),
        ...(trainingType ? { trainingType } : {}),
        ...(movementPattern ? { movementPattern } : {}),
      },
    ];
    if (library === "yoga") {
      filters.push({ library: "yoga" });
    } else if (library === "bodyweight") {
      filters.push({
        $or: [
          { library: "bodyweight" },
          { library: null, equipment: { $size: 1, $all: ["none"] } },
        ],
      });
    } else if (library === "gym") {
      filters.push({
        $or: [
          { library: "gym" },
          {
            library: null,
            $nor: [{ equipment: { $size: 1, $all: ["none"] } }],
          },
        ],
      });
    }
    if (name) {
      const pattern = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      filters.push({
        $or: [{ normalizedName: pattern }, { sanskritName: new RegExp(pattern.source, "i") }],
      });
    }
    if (muscle) filters.push({ $or: [{ primaryMuscle: muscle }, { secondaryMuscles: muscle }] });

    if (sort === "name") {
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

    const allRecords = await Exercise.find({ $and: filters }).maxTimeMS(3000).lean();
    const keyOf = (item: ExerciseRecord) =>
      sort === "difficulty"
        ? String(difficultyRank[item.difficulty])
        : sort === "muscle"
          ? item.primaryMuscle
          : String(-(item.createdAt?.getTime() ?? 0)).padStart(16, "0");
    allRecords.sort((a, b) => {
      if (sort === "difficulty") {
        const diff = difficultyRank[a.difficulty] - difficultyRank[b.difficulty];
        if (diff !== 0) return diff;
      } else if (sort === "muscle") {
        const diff = a.primaryMuscle.localeCompare(b.primaryMuscle);
        if (diff !== 0) return diff;
      } else {
        const diff = (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
        if (diff !== 0) return diff;
      }
      const byName = a.normalizedName.localeCompare(b.normalizedName);
      if (byName !== 0) return byName;
      return a._id.toHexString().localeCompare(b._id.toHexString());
    });

    let startIndex = 0;
    if (cursor !== undefined) {
      const after = readCursor(cursor, fingerprint);
      const index = allRecords.findIndex(
        (item) =>
          keyOf(item) === after.sortValue &&
          item.normalizedName === after.name &&
          item._id.toHexString() === after.id,
      );
      if (index === -1)
        throw new ApiError(400, "INVALID_CURSOR", "Start a new search to use these filters.");
      startIndex = index + 1;
    }

    const page = allRecords.slice(startIndex, startIndex + limit);
    const hasMore = allRecords.length > startIndex + limit;
    const last = page.at(-1);
    const nextCursor =
      hasMore && last
        ? Buffer.from(
            JSON.stringify({
              v: 1,
              name: last.normalizedName,
              sortValue: keyOf(last),
              id: last._id.toHexString(),
              scope: fingerprint,
            }),
          ).toString("base64url")
        : null;
    return {
      data: page.map(serializeExercise),
      meta: { limit, nextCursor, hasMore },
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
