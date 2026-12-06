import { randomUUID } from "node:crypto";
import type {
  Starter,
  Template,
  TemplateCreate,
  TemplateInput,
  TemplatePatch,
  TemplatesQuery,
} from "@repmetrics/shared/planning";
import { workoutSetIssue } from "@repmetrics/shared/workouts";
import { Types } from "mongoose";
import type { ClientSession, Connection } from "mongoose";
import { requireOwnerWrite } from "../auth/evidence.ts";
import { normalizeExerciseName } from "../exercises/model.ts";
import type { ExerciseRecord } from "../exercises/model.ts";
import { ApiError } from "../http-error.ts";
import type { WorkoutService } from "../workouts/service.ts";
import type { PlanningModels, StoredTemplateEntry, TemplateRow } from "./models.ts";
import { planningPage } from "./page.ts";
import { starterRoutines } from "./starters.ts";

const missing = () => new ApiError(404, "TEMPLATE_NOT_FOUND", "This template could not be found.");
const conflict = () =>
  new ApiError(409, "TEMPLATE_CONFLICT", "This template changed. Reload it and try again.");
const unavailable = () =>
  new ApiError(
    422,
    "EXERCISE_UNAVAILABLE",
    "Replace unavailable exercises before starting this template.",
  );
const cursorKey = (row: TemplateRow) => ({ id: row._id.toHexString(), sort: row.normalizedName });

export function createTemplates(
  connection: Connection,
  { Template: Model }: PlanningModels,
  workouts: WorkoutService,
) {
  const Exercise = connection.model<ExerciseRecord>("Exercise");

  async function find(ownerId: string, id: string, session: ClientSession | null = null) {
    const row = await Model.findOne({ _id: id, ownerId }).session(session).lean();
    if (!row) throw missing();
    return row;
  }

  async function exerciseMap(
    ownerId: string,
    ids: (string | Types.ObjectId)[],
    session: ClientSession | null = null,
  ) {
    const exerciseIds = [...new Set(ids.map(String))];
    if (!exerciseIds.length) return new Map<string, ExerciseRecord>();
    const rows = await Exercise.find({
      _id: { $in: exerciseIds },
      ownerId: { $in: [null, new Types.ObjectId(ownerId)] },
      archivedAt: null,
    })
      .select("name measurementType")
      .session(session)
      .lean();
    return new Map(rows.map((row) => [row._id.toHexString(), row]));
  }

  function toDto(row: TemplateRow, available: Map<string, ExerciseRecord>): Template {
    return {
      id: row._id.toHexString(),
      revision: row.revision,
      name: row.name,
      folder: row.folder,
      notes: row.notes,
      updatedAt: row.updatedAt.toISOString(),
      exercises: row.exercises.map(({ exerciseId, name, measurementType, sets }) => {
        const id = exerciseId.toHexString();
        const live = available.get(id);
        return {
          exerciseId: id,
          name: live?.name ?? name,
          measurementType,
          sets,
          available: live?.measurementType === measurementType,
        };
      }),
    };
  }

  async function entries(
    ownerId: string,
    incoming: TemplateInput["exercises"],
    session: ClientSession,
    prior: StoredTemplateEntry[] = [],
  ) {
    const available = await exerciseMap(
      ownerId,
      incoming.map(({ exerciseId }) => exerciseId),
      session,
    );
    const saved = new Map(prior.map((item) => [item.exerciseId.toHexString(), item]));
    return incoming.map(({ exerciseId, sets }) => {
      const found = available.get(exerciseId) ?? saved.get(exerciseId);
      if (!found) throw unavailable();
      for (const set of sets) {
        const issue = workoutSetIssue(
          { ...set, completed: false, setId: "" },
          found.measurementType,
        );
        if (issue) throw new ApiError(422, "INVALID_TEMPLATE_SET", issue);
      }
      return {
        exerciseId: new Types.ObjectId(exerciseId),
        name: found.name,
        measurementType: found.measurementType,
        sets,
      };
    });
  }

  async function starters(): Promise<Starter[]> {
    const keys = [
      ...new Set(starterRoutines.flatMap(({ entries }) => entries.map(([key]) => key))),
    ];
    const rows = await Exercise.find({ ownerId: null, archivedAt: null, catalogKey: { $in: keys } })
      .select("catalogKey name measurementType")
      .lean();
    const catalog = new Map(rows.map((record) => [record.catalogKey, record]));
    return starterRoutines.map(({ key, name, entries }) => {
      const exercises = entries.flatMap(([exerciseKey, count, reps]) => {
        const exercise = catalog.get(exerciseKey);
        return exercise &&
          (exercise.measurementType === "weighted" || exercise.measurementType === "bodyweight")
          ? [
              {
                exerciseId: exercise._id.toHexString(),
                name: exercise.name,
                measurementType: exercise.measurementType,
                sets: Array.from({ length: count }, () => ({ reps })),
                available: true,
              },
            ]
          : [];
      });
      return { key, name, exercises, available: exercises.length === entries.length };
    });
  }

  async function create(ownerId: string, input: TemplateCreate) {
    let template: TemplateInput;
    if ("starterKey" in input) {
      const starter = (await starters()).find(({ key }) => key === input.starterKey);
      if (!starter?.available)
        throw new ApiError(422, "STARTER_UNAVAILABLE", "This starter needs its catalog exercises.");
      template = {
        name: input.name ?? starter.name,
        exercises: starter.exercises.map(({ exerciseId, sets }) => ({ exerciseId, sets })),
      };
    } else template = input;
    return connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const exercises = await entries(ownerId, template.exercises, session);
      const row = await new Model({
        ownerId,
        ...template,
        normalizedName: normalizeExerciseName(template.name),
        normalizedFolder: normalizeExerciseName(template.folder ?? ""),
        exercises,
      }).save({ session });
      return toDto(
        row.toObject(),
        await exerciseMap(
          ownerId,
          exercises.map(({ exerciseId }) => exerciseId),
          session,
        ),
      );
    });
  }

  async function get(ownerId: string, id: string) {
    const row = await find(ownerId, id);
    return toDto(
      row,
      await exerciseMap(
        ownerId,
        row.exercises.map(({ exerciseId }) => exerciseId),
      ),
    );
  }

  async function list(ownerId: string, query: TemplatesQuery) {
    const q = normalizeExerciseName(query.q ?? "");
    const folder = normalizeExerciseName(query.folder ?? "");
    const page = planningPage(query, "templates", ownerId, q, folder);
    const after = page.after;
    const rows = await Model.find({
      ownerId,
      ...(q ? { normalizedName: new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) } : {}),
      ...(folder ? { normalizedFolder: folder } : {}),
      ...(after
        ? {
            $or: [
              { normalizedName: { $gt: after.sort } },
              { normalizedName: after.sort, _id: { $gt: after.id } },
            ],
          }
        : {}),
    })
      .sort({ normalizedName: 1, _id: 1 })
      .limit(query.limit + 1)
      .maxTimeMS(3_000)
      .lean();
    const { data, meta } = page.finish(rows, cursorKey);
    const available = await exerciseMap(
      ownerId,
      data.flatMap((row) => row.exercises.map(({ exerciseId }) => exerciseId)),
    );
    return { data: data.map((row) => toDto(row, available)), meta };
  }

  async function update(ownerId: string, id: string, patch: TemplatePatch) {
    return connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const current = await find(ownerId, id, session);
      if (current.revision !== patch.revision) throw conflict();
      const { revision, exercises, name, folder, notes } = patch;
      const row = await Model.findOneAndUpdate(
        { _id: id, ownerId, revision },
        {
          $set: {
            ...(name !== undefined ? { name, normalizedName: normalizeExerciseName(name) } : {}),
            ...(folder !== undefined
              ? { folder, normalizedFolder: normalizeExerciseName(folder) }
              : {}),
            ...(notes !== undefined ? { notes } : {}),
            ...(exercises
              ? { exercises: await entries(ownerId, exercises, session, current.exercises) }
              : {}),
          },
          $inc: { revision: 1 },
        },
        { session, returnDocument: "after", runValidators: true },
      ).lean();
      if (!row) throw conflict();
      return toDto(
        row,
        await exerciseMap(
          ownerId,
          row.exercises.map(({ exerciseId }) => exerciseId),
          session,
        ),
      );
    });
  }

  async function remove(ownerId: string, id: string, revision: number) {
    await connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const result = await Model.deleteOne({ _id: id, ownerId, revision }, { session });
      if (!result.deletedCount) {
        await find(ownerId, id, session);
        throw conflict();
      }
    });
  }

  function start(ownerId: string, id: string, key: string) {
    return workouts.startFromTemplate(ownerId, key, id, async (session) => {
      const row = await find(ownerId, id, session);
      const available = await exerciseMap(
        ownerId,
        row.exercises.map(({ exerciseId }) => exerciseId),
        session,
      );
      if (
        row.exercises.some(
          ({ exerciseId, measurementType }) =>
            available.get(exerciseId.toHexString())?.measurementType !== measurementType,
        )
      )
        throw unavailable();
      return {
        title: row.name,
        notes: row.notes,
        exercises: row.exercises.map(({ exerciseId, sets }) => ({
          entryId: randomUUID(),
          exerciseId: exerciseId.toHexString(),
          sets: sets.map((set) => ({ ...set, setId: randomUUID(), completed: false })),
        })),
      };
    });
  }

  return { create, get, list, update, remove, start, starters };
}
