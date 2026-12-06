import type { GoalInput, GoalPatch, GoalsQuery } from "@repmetrics/shared/planning";
import { Types } from "mongoose";
import type { ClientSession, Connection } from "mongoose";
import { createAnalyticsSource } from "../analytics/source.ts";
import { incrementEvidence } from "../auth/evidence.ts";
import type { ExerciseRecord } from "../exercises/model.ts";
import { ApiError } from "../http-error.ts";
import type { GoalRow, PlanningModels } from "./models.ts";
import { planningPage } from "./page.ts";
import { goalTracker, validateGoalWindow } from "./progress.ts";

const missing = () => new ApiError(404, "GOAL_NOT_FOUND", "This goal could not be found.");
const goalKey = (row: GoalRow) => ({
  id: row._id.toHexString(),
  sort: row.createdAt.toISOString(),
});

export function createGoals(
  connection: Connection,
  { Goal: Model, Award }: PlanningModels,
  now: () => Date,
) {
  const source = createAnalyticsSource(connection);
  const Exercise = connection.model<ExerciseRecord>("Exercise");

  async function find(ownerId: string, id: string, session: ClientSession) {
    const goal = await Model.findOne({ _id: id, ownerId }).session(session).lean();
    if (!goal) throw missing();
    return goal;
  }

  async function progress(ownerId: string, rows: GoalRow[], session: ClientSession) {
    const trackers = rows.map(goalTracker);
    const first = trackers[0];
    if (!first) return trackers;
    let from = first.from;
    let to = first.to;
    for (const tracker of trackers) {
      if (tracker.from < from) from = tracker.from;
      if (tracker.to > to) to = tracker.to;
    }
    for await (const workout of source.evidence(ownerId, { from, to }, "UTC", { session })) {
      for (const tracker of trackers) tracker.add(workout);
    }
    return trackers;
  }

  function get(ownerId: string, id: string) {
    const current = now();
    return source.withSnapshot(async (session) => {
      const row = await find(ownerId, id, session);
      const [tracker] = await progress(ownerId, [row], session);
      if (!tracker) throw missing();
      return tracker.dto(current);
    });
  }

  function list(ownerId: string, query: GoalsQuery) {
    const page = planningPage(query, "goals", ownerId, query.status);
    const after = page.after;
    const current = now();
    return source.withSnapshot(async (session) => {
      const rows = await Model.find({
        ownerId,
        ...(query.status === "archived"
          ? { archivedAt: { $ne: null } }
          : query.status
            ? { archivedAt: null }
            : {}),
      })
        .sort({ createdAt: -1, _id: -1 })
        .maxTimeMS(3_000)
        .session(session)
        .lean();
      const remaining = after
        ? rows.filter((row) => {
            const key = goalKey(row);
            return key.sort < after.sort || (key.sort === after.sort && key.id < after.id);
          })
        : rows;
      const trackers = await progress(
        ownerId,
        query.status ? remaining : remaining.slice(0, query.limit + 1),
        session,
      );
      const states = trackers.map((tracker) => ({ row: tracker.goal, data: tracker.dto(current) }));
      const filtered = query.status
        ? states.filter(({ data }) => data.status === query.status)
        : states;
      const result = page.finish(filtered, ({ row }) => goalKey(row));
      return { data: result.data.map(({ data }) => data), meta: result.meta };
    });
  }

  async function create(ownerId: string, timezone: string, input: GoalInput) {
    validateGoalWindow(input);
    const id = await connection.transaction(async (session) => {
      let exerciseName: string | undefined;
      if (input.exerciseId) {
        const exercise = await Exercise.findOne({
          _id: input.exerciseId,
          ownerId: { $in: [null, new Types.ObjectId(ownerId)] },
          archivedAt: null,
        })
          .select("name measurementType")
          .session(session)
          .lean();
        if (!exercise)
          throw new ApiError(422, "EXERCISE_UNAVAILABLE", "Choose an available exercise.");
        if (
          input.type === "exerciseReps"
            ? exercise.measurementType === "timed"
            : exercise.measurementType !== "weighted"
        )
          throw new ApiError(
            422,
            "GOAL_MEASUREMENT",
            "This goal does not match the exercise measurement.",
          );
        exerciseName = exercise.name;
      }
      const row = await new Model({ ...input, ownerId, timezone, exerciseName }).save({ session });
      await incrementEvidence(connection, ownerId, session);
      return row._id.toHexString();
    });
    return get(ownerId, id);
  }

  async function update(ownerId: string, id: string, input: GoalPatch) {
    const archivedAt = now();
    await connection.transaction(async (session) => {
      const current = await find(ownerId, id, session);
      const patch = {
        ...(input.name && input.name !== current.name ? { name: input.name } : {}),
        ...(input.archive && !current.archivedAt ? { archivedAt } : {}),
      };
      if (!Object.keys(patch).length) return;
      await Model.updateOne(
        { _id: id, ownerId },
        { $set: patch },
        { session, runValidators: true },
      );
      await incrementEvidence(connection, ownerId, session);
    });
    return get(ownerId, id);
  }

  function remove(ownerId: string, id: string) {
    return connection.transaction(async (session) => {
      if (!(await Model.deleteOne({ _id: id, ownerId }, { session })).deletedCount) throw missing();
      await Award.deleteOne({ ownerId, achievementKey: `goal:${id}` }, { session });
      await incrementEvidence(connection, ownerId, session);
    });
  }

  return { create, get, list, update, remove };
}
