import type { ExportFormat } from "@repmetrics/shared";
import { Types } from "mongoose";
import type { ClientSession, Connection, mongo } from "mongoose";
import type { ExerciseRecord } from "../exercises/model.ts";
import { serializeExercise } from "../exercises/service.ts";
import type { GoalRow, TemplateRow } from "../planning/models.ts";
import type { WorkoutRecord } from "../workouts/models.ts";
import { serializeWorkout } from "../workouts/service.ts";
import { unauthorized } from "./errors.ts";
import type { AuthUser } from "./models.ts";
import { serializeUser } from "./user-dto.ts";

const columns = [
  "workout_id",
  "title",
  "notes",
  "started_at",
  "completed_at",
  "duration_seconds",
  "exercise_name",
  "measurement",
  "exercise_id",
  "set_number",
  "set_completed",
  "reps",
  "load_grams",
  "assistance_grams",
  "set_seconds",
  "rest_seconds",
  "rpe",
];

function csvRow(fields: (string | number | boolean | null | undefined)[]) {
  return (
    fields
      .map((value) => {
        if (value == null) return "";
        if (typeof value !== "string") return String(value);
        const cell = /^[\t\r\n]|^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(value) ? "'" + value : value;
        return '"' + cell.replaceAll('"', '""') + '"';
      })
      .join(",") + "\r\n"
  );
}

type OwnedRecord = { _id: Types.ObjectId; ownerId?: Types.ObjectId | null };

export function createAccountExport(connection: Connection) {
  const db = connection.db;
  if (!db) throw new Error("Account export requires an open database.");

  function records<T extends OwnedRecord>(
    collection: string,
    ownerId: Types.ObjectId,
    session: ClientSession,
    completedOnly = false,
  ) {
    return db!
      .collection<T>(collection)
      .find({ ownerId, ...(completedOnly ? { status: "completed" } : {}) } as mongo.Filter<T>, {
        session,
        batchSize: 50,
        maxTimeMS: 10_000,
      });
  }

  async function* csv(ownerId: Types.ObjectId, session: ClientSession) {
    yield csvRow(columns);
    for await (const saved of records<WorkoutRecord>("workouts", ownerId, session, true)) {
      const workout = serializeWorkout(saved);
      const workoutFields = [
        workout.id,
        workout.title,
        workout.notes,
        workout.startedAt,
        workout.completedAt,
        workout.durationSeconds,
      ];
      for (const exercise of workout.exercises) {
        const exerciseFields = [
          ...workoutFields,
          exercise.snapshot.name,
          exercise.snapshot.measurementType,
          exercise.exerciseId,
        ];
        for (const [index, set] of exercise.sets.entries()) {
          yield csvRow([
            ...exerciseFields,
            index + 1,
            set.completed,
            set.reps,
            set.loadGrams,
            set.assistanceGrams,
            set.seconds,
            set.restSeconds,
            set.rpe,
          ]);
        }
      }
    }
  }

  async function* array<T>(rows: AsyncIterable<T>, map: (row: T) => unknown) {
    let separator = "[";
    for await (const row of rows) {
      yield separator + JSON.stringify(map(row));
      separator = ",";
    }
    yield separator === "[" ? "[]" : "]";
  }

  async function* json(owner: AuthUser, session: ClientSession) {
    const id = owner._id;
    yield `{"schemaVersion":1,"profile":${JSON.stringify(serializeUser(owner))},"workouts":`;
    yield* array(records<WorkoutRecord>("workouts", id, session), serializeWorkout);
    yield ',"exercises":';
    yield* array(records<ExerciseRecord>("exercises", id, session), (row) => ({
      ...serializeExercise(row),
      archivedAt: row.archivedAt?.toISOString() ?? null,
    }));
    yield ',"templates":';
    yield* array(records<TemplateRow>("templates", id, session), (row) => ({
      id: row._id.toHexString(),
      name: row.name,
      folder: row.folder,
      notes: row.notes,
      exercises: row.exercises.map(({ exerciseId, name, measurementType, sets }) => ({
        exerciseId: exerciseId.toHexString(),
        name,
        measurementType,
        sets: sets.map(({ reps, loadGrams, assistanceGrams, seconds, restSeconds }) => ({
          reps,
          loadGrams,
          assistanceGrams,
          seconds,
          restSeconds,
        })),
      })),
      updatedAt: row.updatedAt.toISOString(),
    }));
    yield ',"goals":';
    yield* array(records<GoalRow>("goals", id, session), (row) => ({
      id: row._id.toHexString(),
      name: row.name,
      type: row.type,
      target: row.target,
      exerciseId: row.exerciseId?.toHexString(),
      exerciseName: row.exerciseName,
      timezone: row.timezone,
      windowStart: row.windowStart,
      windowEndExclusive: row.windowEndExclusive,
      archivedAt: row.archivedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
    yield "}";
  }

  return async (ownerId: string, format: ExportFormat) => {
    const session = await connection.startSession({ snapshot: true });
    try {
      const owner = await db.collection<AuthUser>("users").findOne(
        { _id: new Types.ObjectId(ownerId), state: "active" },
        {
          session,
          projection: {
            emailNormalized: 1,
            displayName: 1,
            preferences: 1,
            onboardedAt: 1,
            createdAt: 1,
          },
        },
      );
      if (!owner) throw unauthorized();
      return {
        content: format === "csv" ? csv(owner._id, session) : json(owner, session),
        close: () => session.endSession(),
      };
    } catch (error) {
      await session.endSession();
      throw error;
    }
  };
}
