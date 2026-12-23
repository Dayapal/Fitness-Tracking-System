import { createHash, randomUUID } from "node:crypto";
import { Temporal } from "@js-temporal/polyfill";
import { objectIdSchema } from "@repmetrics/shared";
import { workoutLimits, workoutSetIssue } from "@repmetrics/shared/workouts";
import type {
  ExercisePerformanceQuery,
  ExercisePerformanceResponse,
  Workout,
  WorkoutCreate,
  WorkoutExercise,
  WorkoutExerciseInput,
  WorkoutHistoryQuery,
  WorkoutHistoryResponse,
  WorkoutPatch,
  WorkoutSummary,
} from "@repmetrics/shared/workouts";
import { Types } from "mongoose";
import type { ClientSession, Connection, QueryFilter } from "mongoose";
import { z } from "zod";
import { incrementEvidence, requireOwnerWrite } from "../auth/evidence.ts";
import { initializeExerciseModel, normalizeExerciseName } from "../exercises/model.ts";
import { ApiError } from "../http-error.ts";
import { initializeWorkoutModels } from "./models.ts";
import type { WorkoutReceipt, WorkoutRecord } from "./models.ts";

type RecordEntry = WorkoutRecord["exercises"][number];
type Operation = WorkoutReceipt["operation"];
type Filter = QueryFilter<WorkoutRecord>;
type SummaryFields = Pick<
  WorkoutRecord,
  "_id" | "title" | "workoutType" | "startedAt" | "completedAt" | "durationSeconds"
>;
const receiptLifetime = 24 * 60 * 60 * 1000;
const cursorSchema = z.strictObject({
  v: z.literal(1),
  at: z.iso.datetime(),
  id: objectIdSchema,
  scope: z.string().length(64),
});

function workoutMissing(): ApiError {
  return new ApiError(404, "WORKOUT_NOT_FOUND", "This workout could not be found.");
}

function conflict(): ApiError {
  return new ApiError(
    409,
    "WORKOUT_CONFLICT",
    "This workout changed. Review the saved copy before updating it.",
  );
}

function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function summary(workout: SummaryFields, exerciseCount: number): WorkoutSummary {
  return {
    id: workout._id.toHexString(),
    title: workout.title,
    ...(workout.workoutType ? { workoutType: workout.workoutType } : {}),
    startedAt: workout.startedAt.toISOString(),
    completedAt: workout.completedAt?.toISOString() ?? null,
    durationSeconds: workout.durationSeconds ?? null,
    exerciseCount,
  };
}

function serializeEntry(entry: RecordEntry): WorkoutExercise {
  const { name, primaryMuscle, secondaryMuscles, measurementType } = entry.snapshot;
  return {
    entryId: entry.entryId,
    exerciseId: entry.exerciseId.toHexString(),
    snapshot: { name, primaryMuscle, secondaryMuscles, measurementType },
    sets: entry.sets.map(
      ({
        setId,
        completed,
        reps,
        loadGrams,
        assistanceGrams,
        seconds,
        restSeconds,
        rpe,
        side,
      }) => ({
        setId,
        completed,
        reps: reps ?? undefined,
        loadGrams: loadGrams ?? undefined,
        assistanceGrams: assistanceGrams ?? undefined,
        seconds: seconds ?? undefined,
        restSeconds: restSeconds ?? undefined,
        rpe: rpe ?? undefined,
        ...(side ? { side } : {}),
      }),
    ),
  };
}

export function serializeWorkout(workout: WorkoutRecord): Workout {
  return {
    ...summary(workout, workout.exercises.length),
    status: workout.status,
    revision: workout.revision,
    notes: workout.notes ?? "",
    exercises: workout.exercises.map(serializeEntry),
  };
}

function requireCompletedSet(
  entries: ReadonlyArray<{ sets: ReadonlyArray<{ completed: boolean }> }>,
) {
  if (!entries.some((entry) => entry.sets.some((set) => set.completed))) {
    throw new ApiError(422, "NO_COMPLETED_SETS", "Complete at least one set to finish a workout.");
  }
}

function duration(start: Date, finish: Date) {
  const elapsed = finish.getTime() - start.getTime();
  if (
    elapsed < 0 ||
    elapsed > workoutLimits.durationSeconds * 1000 ||
    finish.getTime() > Date.now()
  ) {
    throw new ApiError(
      422,
      "INVALID_WORKOUT_TIME",
      "Use a start and finish at most seven days apart. The finish cannot be in the future.",
    );
  }
  return Math.floor(elapsed / 1000);
}

function pageBoundary(
  cursor: string | undefined,
  scope: string,
  direction: 1 | -1,
): Filter | undefined {
  if (cursor === undefined) return undefined;
  const invalid = () =>
    new ApiError(400, "INVALID_CURSOR", "Start a new search to use these filters.");
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw invalid();
  let decoded: unknown;
  try {
    decoded = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw invalid();
  }
  const result = cursorSchema.safeParse(decoded);
  if (!result.success || result.data.scope !== scope) throw invalid();
  const at = new Date(result.data.at);
  const id = new Types.ObjectId(result.data.id);
  return {
    $or: [
      { completedAt: direction === -1 ? { $lt: at } : { $gt: at } },
      { completedAt: at, _id: direction === -1 ? { $lt: id } : { $gt: id } },
    ],
  };
}

function paginate<T extends Pick<WorkoutRecord, "_id" | "completedAt">>(
  records: T[],
  limit: number,
  scope: string,
) {
  const page = records.slice(0, limit);
  const last = page.at(-1);
  const nextCursor =
    records.length > limit && last?.completedAt
      ? Buffer.from(
          JSON.stringify({
            v: 1,
            at: last.completedAt.toISOString(),
            id: last._id.toHexString(),
            scope,
          }),
        ).toString("base64url")
      : null;
  return { page, meta: { limit, nextCursor, hasMore: nextCursor !== null } };
}

export async function createWorkoutService(connection: Connection) {
  const { Workout, Receipt } = await initializeWorkoutModels(connection);
  const Exercise = await initializeExerciseModel(connection);

  async function findOwned(ownerId: string, id: string, session: ClientSession | null = null) {
    const result = await Workout.findOne({ _id: id, ownerId }).session(session).lean();
    if (!result) throw workoutMissing();
    return result;
  }

  async function replay(
    ownerId: string,
    key: string,
    requestDigest: string,
    session: ClientSession | null,
  ) {
    const receipt = await Receipt.findOne({ ownerId, key }).session(session).lean();
    if (!receipt) return null;
    if (receipt.expiresAt.getTime() <= Date.now())
      throw new ApiError(
        409,
        "IDEMPOTENCY_KEY_EXPIRED",
        "Start this action again with a new request key.",
      );
    if (receipt.digest !== requestDigest)
      throw new ApiError(
        409,
        "IDEMPOTENCY_KEY_CONFLICT",
        "This request key has already been used for another action.",
      );
    const result = await Workout.findOne({
      _id: receipt.workoutId,
      ownerId,
      revision: receipt.revision,
    })
      .session(session)
      .lean();
    if (!result)
      throw new ApiError(
        409,
        "IDEMPOTENCY_RESULT_CHANGED",
        "This action already ran. Reload the current workout.",
      );
    return result;
  }

  async function lifecycle(
    ownerId: string,
    key: string,
    operation: Operation,
    payload: unknown,
    action: (session: ClientSession) => Promise<WorkoutRecord>,
  ) {
    const requestDigest = digest([operation, payload]);
    try {
      const workout = await connection.transaction(async (session) => {
        await requireOwnerWrite(connection, ownerId, session);
        const existing = await replay(ownerId, key, requestDigest, session);
        if (existing) return existing;
        const result = await action(session);
        await new Receipt({
          ownerId,
          key,
          operation,
          digest: requestDigest,
          workoutId: result._id,
          revision: result.revision,
          expiresAt: new Date(Date.now() + receiptLifetime),
        }).save({ session });
        return result;
      });
      return serializeWorkout(workout);
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === 11000) {
        const result = await replay(ownerId, key, requestDigest, null);
        if (result) return serializeWorkout(result);
        if (operation !== "complete")
          throw new ApiError(
            409,
            "ACTIVE_DRAFT_EXISTS",
            "Resume or discard your active workout before starting another.",
          );
      }
      throw error;
    }
  }

  async function resolveEntries(
    ownerId: string,
    incoming: WorkoutExerciseInput[],
    existing: RecordEntry[],
    session: ClientSession,
  ) {
    const retained = new Map(existing.map((entry) => [entry.entryId, entry]));
    const newIds = [
      ...new Set(
        incoming.filter((entry) => !retained.has(entry.entryId)).map((entry) => entry.exerciseId),
      ),
    ];
    const available = newIds.length
      ? await Exercise.find({
          _id: { $in: newIds },
          ownerId: { $in: [null, new Types.ObjectId(ownerId)] },
          archivedAt: null,
        })
          .session(session)
          .lean()
      : [];
    if (available.length !== newIds.length)
      throw new ApiError(
        422,
        "EXERCISE_UNAVAILABLE",
        "One or more exercises are no longer available. Remove or replace them to save.",
      );
    const byId = new Map(available.map((exercise) => [exercise._id.toHexString(), exercise]));
    const customIds = available
      .filter((exercise) => exercise.ownerId != null)
      .map((exercise) => exercise._id);
    if (customIds.length) {
      await Exercise.updateMany(
        { _id: { $in: customIds }, ownerId, archivedAt: null },
        { $set: { usedInWorkout: true }, $inc: { __v: 1 } },
        { session, timestamps: false },
      );
    }

    return incoming.map((entry, index) => {
      const old = retained.get(entry.entryId);
      if (old && old.exerciseId.toHexString() !== entry.exerciseId) {
        throw new ApiError(
          422,
          "EXERCISE_ENTRY_CHANGED",
          "Use a new entry ID when replacing an exercise.",
        );
      }
      const source = old?.snapshot ?? byId.get(entry.exerciseId);
      if (!source)
        throw new ApiError(
          422,
          "EXERCISE_UNAVAILABLE",
          "One or more exercises are no longer available.",
        );
      const { name, primaryMuscle, secondaryMuscles, measurementType } = source;
      for (const [setIndex, set] of entry.sets.entries()) {
        const issue = workoutSetIssue(set, measurementType);
        if (issue)
          throw new ApiError(422, "INVALID_WORKOUT_SET", issue, {
            [`exercises.${index}.sets.${setIndex}`]: [issue],
          });
      }
      return {
        ...entry,
        exerciseId: new Types.ObjectId(entry.exerciseId),
        snapshot: { name, primaryMuscle, secondaryMuscles, measurementType },
      };
    });
  }

  async function create(ownerId: string, key: string, input: WorkoutCreate) {
    const title = input.title ?? "Workout";
    return lifecycle(ownerId, key, "create", input, (session) =>
      new Workout({
        ownerId,
        status: "draft",
        title,
        titleSearch: normalizeExerciseName(title),
        ...(input.workoutType ? { workoutType: input.workoutType } : {}),
        startedAt: new Date(),
      }).save({ session }),
    );
  }

  function startFromTemplate(
    ownerId: string,
    key: string,
    templateId: string,
    load: (
      session: ClientSession,
    ) => Promise<{ title: string; notes: string; exercises: WorkoutExerciseInput[] }>,
  ) {
    return lifecycle(ownerId, key, "templateStart", { templateId }, async (session) => {
      const { title, notes, exercises } = await load(session);
      return new Workout({
        ownerId,
        status: "draft",
        title,
        titleSearch: normalizeExerciseName(title),
        notes,
        startedAt: new Date(),
        exercises: await resolveEntries(ownerId, exercises, [], session),
      }).save({ session });
    });
  }

  async function get(ownerId: string, id: string) {
    return serializeWorkout(await findOwned(ownerId, id));
  }

  async function active(ownerId: string) {
    const workout = await Workout.findOne({ ownerId, status: "draft" }).lean();
    return workout ? serializeWorkout(workout) : null;
  }

  async function update(ownerId: string, id: string, input: WorkoutPatch) {
    return connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const saved = await findOwned(ownerId, id, session);
      if (input.revision !== saved.revision) throw conflict();
      if (input.completedAt && saved.status === "draft")
        throw new ApiError(
          422,
          "WORKOUT_STILL_DRAFT",
          "Finish the draft before editing its completion time.",
        );
      const startedAt = input.startedAt ? new Date(input.startedAt) : saved.startedAt;
      if (startedAt.getTime() > Date.now())
        throw new ApiError(422, "INVALID_WORKOUT_TIME", "The start time cannot be in the future.");
      const entries = input.exercises
        ? await resolveEntries(ownerId, input.exercises, saved.exercises, session)
        : saved.exercises;
      const completedAt = input.completedAt ? new Date(input.completedAt) : saved.completedAt;
      if (completedAt) requireCompletedSet(entries);

      const title = input.title ?? saved.title;
      const result = await Workout.findOneAndUpdate(
        { _id: id, ownerId, revision: input.revision },
        {
          $set: {
            title,
            titleSearch: normalizeExerciseName(title),
            ...(input.workoutType ? { workoutType: input.workoutType } : {}),
            notes: input.notes ?? saved.notes ?? "",
            exercises: entries,
            startedAt,
            completedAt: completedAt ?? null,
            durationSeconds: completedAt ? duration(startedAt, completedAt) : null,
          },
          $inc: { revision: 1 },
        },
        { session, returnDocument: "after", runValidators: true },
      ).lean();
      if (!result) throw conflict();
      if (result.status === "completed") await incrementEvidence(connection, ownerId, session);
      return serializeWorkout(result);
    });
  }

  async function complete(ownerId: string, id: string, key: string, revision: number) {
    return lifecycle(ownerId, key, "complete", { id, revision }, async (session) => {
      const draft = await findOwned(ownerId, id, session);
      if (draft.revision !== revision || draft.status !== "draft") throw conflict();
      requireCompletedSet(draft.exercises);
      const completedAt = new Date();
      const result = await Workout.findOneAndUpdate(
        { _id: id, ownerId, revision, status: "draft" },
        {
          $set: {
            status: "completed",
            completedAt,
            durationSeconds: duration(draft.startedAt, completedAt),
          },
          $inc: { revision: 1 },
        },
        { session, returnDocument: "after", runValidators: true },
      ).lean();
      if (!result) throw conflict();
      await incrementEvidence(connection, ownerId, session);
      return result;
    });
  }

  async function duplicate(ownerId: string, id: string, key: string) {
    return lifecycle(ownerId, key, "duplicate", { id }, async (session) => {
      const source = await findOwned(ownerId, id, session);
      if (source.status !== "completed")
        throw new ApiError(
          422,
          "WORKOUT_STILL_DRAFT",
          "Only completed workouts can be duplicated.",
        );
      const entries = await resolveEntries(
        ownerId,
        source.exercises.map(serializeEntry).map((entry) => ({
          entryId: randomUUID(),
          exerciseId: entry.exerciseId,
          sets: entry.sets.map(({ reps, loadGrams, assistanceGrams, seconds, restSeconds }) => ({
            setId: randomUUID(),
            completed: false,
            reps,
            loadGrams,
            assistanceGrams,
            seconds,
            restSeconds,
          })),
        })),
        [],
        session,
      );
      return new Workout({
        ownerId,
        status: "draft",
        title: source.title,
        titleSearch: source.titleSearch,
        startedAt: new Date(),
        exercises: entries,
      }).save({ session });
    });
  }

  async function remove(ownerId: string, id: string, revision: number) {
    await connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const existing = await findOwned(ownerId, id, session);
      if (existing.revision !== revision) throw conflict();
      const result = await Workout.deleteOne({ _id: id, ownerId, revision }, { session });
      if (!result.deletedCount) throw conflict();
      if (existing.status === "completed") await incrementEvidence(connection, ownerId, session);
    });
  }

  async function history(
    ownerId: string,
    accountTimezone: string,
    input: WorkoutHistoryQuery,
  ): Promise<WorkoutHistoryResponse> {
    const {
      q,
      exerciseId,
      from,
      to,
      timezone = accountTimezone,
      sort = "newest",
      limit,
      cursor,
    } = input;
    if (from && to && from >= to)
      throw new ApiError(422, "INVALID_DATE_RANGE", "The end date must be after the start date.");
    const zone = new Intl.DateTimeFormat("en", { timeZone: timezone }).resolvedOptions().timeZone;
    const boundary = (date: string) =>
      new Date(Temporal.PlainDate.from(date).toZonedDateTime(zone).epochMilliseconds);
    const name = q ? normalizeExerciseName(q) : "";
    const literal = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const direction = sort === "newest" ? -1 : 1;
    const scope = digest(["history", ownerId, name, exerciseId, from, to, zone, sort]);
    const base: Filter = {
      ownerId: new Types.ObjectId(ownerId),
      status: "completed",
      ...(name
        ? {
            $or: [
              { titleSearch: new RegExp(literal) },
              { "exercises.snapshot.name": new RegExp(literal.replaceAll(" ", "\\s+"), "i") },
            ],
          }
        : {}),
      ...(exerciseId ? { "exercises.exerciseId": new Types.ObjectId(exerciseId) } : {}),
      ...(from || to
        ? {
            completedAt: {
              ...(from ? { $gte: boundary(from) } : {}),
              ...(to ? { $lt: boundary(to) } : {}),
            },
          }
        : {}),
    };
    const pageFilter = pageBoundary(cursor, scope, direction);
    const records = await Workout.aggregate<SummaryFields & { exerciseCount: number }>([
      { $match: pageFilter ? { $and: [base, pageFilter] } : base },
      { $sort: { completedAt: direction, _id: direction } },
      { $limit: limit + 1 },
      {
        $project: {
          title: 1,
          workoutType: 1,
          startedAt: 1,
          completedAt: 1,
          durationSeconds: 1,
          exerciseCount: { $size: { $ifNull: ["$exercises", []] } },
        },
      },
    ]).option({ maxTimeMS: 3000 });
    const { page, meta } = paginate(records, limit, scope);
    return { data: page.map((row) => summary(row, row.exerciseCount)), meta };
  }

  async function performance(
    ownerId: string,
    exerciseId: string,
    { limit, cursor }: ExercisePerformanceQuery,
  ): Promise<ExercisePerformanceResponse> {
    const exercise = new Types.ObjectId(exerciseId);
    const scope = digest(["performance", ownerId, exerciseId]);
    const pageFilter = pageBoundary(cursor, scope, -1);
    const base: Filter = {
      ownerId,
      status: "completed",
      exercises: {
        $elemMatch: { exerciseId: exercise, sets: { $elemMatch: { completed: true } } },
      },
    };
    const records = await Workout.find(pageFilter ? { $and: [base, pageFilter] } : base)
      .sort({ completedAt: -1, _id: -1 })
      .limit(limit + 1)
      .maxTimeMS(3000)
      .lean();
    if (
      !records.length &&
      !cursor &&
      !(await Exercise.exists({
        _id: exercise,
        ownerId: { $in: [null, new Types.ObjectId(ownerId)] },
        archivedAt: null,
      }))
    ) {
      throw new ApiError(404, "EXERCISE_NOT_FOUND", "This exercise could not be found.");
    }
    const { page, meta } = paginate(records, limit, scope);
    return {
      data: page.map((record) => ({
        workoutId: record._id.toHexString(),
        title: record.title,
        completedAt: record.completedAt!.toISOString(),
        exercises: record.exercises
          .filter(
            (entry) => entry.exerciseId.equals(exercise) && entry.sets.some((set) => set.completed),
          )
          .map(serializeEntry)
          .map((entry) => ({ ...entry, sets: entry.sets.filter((set) => set.completed) })),
      })),
      meta,
    };
  }

  return {
    create,
    get,
    active,
    update,
    complete,
    duplicate,
    remove,
    history,
    performance,
    startFromTemplate,
  };
}

export type WorkoutService = Awaited<ReturnType<typeof createWorkoutService>>;
