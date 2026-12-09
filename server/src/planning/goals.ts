import type { Goal, GoalInput, GoalPatch, GoalsQuery } from "@repmetrics/shared/planning";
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

  async function progress(
    ownerId: string,
    trackers: ReturnType<typeof goalTracker>[],
    session: ClientSession,
  ) {
    const first = trackers[0];
    if (!first) return;
    let from = first.from;
    let to = first.to;
    for (const tracker of trackers) {
      if (tracker.from < from) from = tracker.from;
      if (tracker.to > to) to = tracker.to;
    }
    for await (const workout of source.evidence(ownerId, { from, to }, "UTC", { session })) {
      for (const tracker of trackers) tracker.add(workout);
    }
  }

  function get(ownerId: string, id: string) {
    const current = now();
    return source.withSnapshot(async (session) => {
      const row = await find(ownerId, id, session);
      const tracker = goalTracker(row);
      await progress(ownerId, [tracker], session);
      return tracker.dto(current);
    });
  }

  function list(ownerId: string, query: GoalsQuery) {
    const page = planningPage(query, "goals", ownerId, query.status);
    const current = now();
    return source.withSnapshot(async (session) => {
      const { status } = query;
      const batchSize =
        status && status !== "archived" ? Math.max(24, query.limit + 1) : query.limit + 1;
      const matches: { row: GoalRow; data: Goal }[] = [];
      let after = page.after;
      while (matches.length <= query.limit) {
        const date = after ? new Date(after.sort) : undefined;
        if (
          after &&
          (!date || !Number.isFinite(date.getTime()) || date.toISOString() !== after.sort)
        )
          throw new ApiError(400, "INVALID_CURSOR", "Start a new goal list.");
        const rows = await Model.find({
          ownerId,
          ...(status === "archived"
            ? { archivedAt: { $ne: null } }
            : status
              ? { archivedAt: null }
              : {}),
          ...(date && after
            ? { $or: [{ createdAt: { $lt: date } }, { createdAt: date, _id: { $lt: after.id } }] }
            : {}),
        })
          .sort({ createdAt: -1, _id: -1 })
          .limit(batchSize)
          .maxTimeMS(3_000)
          .session(session)
          .lean();
        const trackers = rows
          .map(goalTracker)
          .filter(({ to }) =>
            status === "active" ? current < to : status === "expired" ? current >= to : true,
          );
        await progress(ownerId, trackers, session);
        for (const tracker of trackers) {
          const data = tracker.dto(current);
          if (!status || status === data.status) matches.push({ row: tracker.goal, data });
        }
        const last = rows.at(-1);
        if (!last || rows.length < batchSize) break;
        after = goalKey(last);
      }
      const result = page.finish(matches, ({ row }) => goalKey(row));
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
