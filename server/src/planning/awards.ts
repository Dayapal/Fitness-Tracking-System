import { createHash } from "node:crypto";
import type { Achievement, AchievementsQuery } from "@repmetrics/shared/planning";
import type { RecordEvent } from "@repmetrics/shared/analytics";
import { Types } from "mongoose";
import type { ClientSession, Connection } from "mongoose";
import { z } from "zod";
import { replayWorkout } from "../analytics/records.ts";
import { createAnalyticsSource } from "../analytics/source.ts";
import { unauthorized } from "../auth/service.ts";
import { ApiError } from "../http-error.ts";
import type { AwardRow, PlanningModels } from "./models.ts";
import { planningPage } from "./page.ts";
import { goalTracker } from "./progress.ts";

const milestones = [3, 7, 14, 30];
const earnedKey = (row: AwardRow) => ({
  id: row._id.toHexString(),
  sort: row.earnedAt.toISOString(),
});
type NewAward = Omit<AwardRow, "_id" | "ownerId" | "evidenceRevision">;

export function createAwards(connection: Connection, { Goal, Award }: PlanningModels) {
  if (!connection.db) throw new Error("Achievements require an open database.");
  const users = connection.db.collection<{
    _id: Types.ObjectId;
    state: string;
    evidenceRevision?: number;
    achievementRevision?: number;
  }>("users");
  const source = createAnalyticsSource(connection);

  async function evidence(ownerId: string, session: ClientSession) {
    const goals = (await Goal.find({ ownerId }).session(session).lean()).map(goalTracker);
    const best = new Map<string, RecordEvent>();
    const awards: NewAward[] = [];
    const awardedStreaks = new Set<number>();
    let previousDay: string | undefined;
    let streak = 0;
    for await (const workout of source.evidence(ownerId, {}, "UTC", { session })) {
      for (const goal of goals) goal.add(workout);
      const workoutId = workout._id.toHexString();
      const recordedExercises = new Set<string>();
      for (const event of replayWorkout(workout, best)) {
        if (recordedExercises.has(event.exerciseId)) continue;
        recordedExercises.add(event.exerciseId);
        awards.push({
          kind: "personalRecord",
          achievementKey: `record:${event.exerciseId}:${workoutId}`,
          name: `Personal record · ${event.exerciseName}`,
          earnedAt: workout.completedAt,
          evidence: {
            workoutId,
            exerciseId: event.exerciseId,
            recordKind: event.kind,
            ...(event.setId ? { setId: event.setId } : {}),
          },
        });
      }
      if (workout.date !== previousDay) {
        streak =
          previousDay && Date.parse(workout.date) - Date.parse(previousDay) === 86_400_000
            ? streak + 1
            : 1;
        previousDay = workout.date;
        if (milestones.includes(streak) && !awardedStreaks.has(streak)) {
          awardedStreaks.add(streak);
          awards.push({
            kind: "consistency",
            achievementKey: `streak:${streak}`,
            name: `${streak}-day training streak`,
            earnedAt: workout.completedAt,
            evidence: { workoutId, streakDays: streak },
          });
        }
      }
    }
    for (const tracker of goals) {
      const earned = tracker.earned();
      if (!earned) continue;
      const goalId = tracker.goal._id.toHexString();
      awards.push({
        kind: "goal",
        achievementKey: `goal:${goalId}`,
        name: tracker.goal.name,
        earnedAt: earned.earnedAt,
        evidence: {
          workoutId: earned.workoutId,
          goalId,
          ...(earned.setId ? { setId: earned.setId } : {}),
          ...(tracker.goal.exerciseId ? { exerciseId: tracker.goal.exerciseId.toHexString() } : {}),
        },
      });
    }
    return awards;
  }

  function list(ownerId: string, query: AchievementsQuery) {
    const owner = new Types.ObjectId(ownerId);
    const page = planningPage(query, "achievements", ownerId, query.kind);
    const after = page.after;
    const cursorDate = after ? z.iso.datetime().safeParse(after.sort) : undefined;
    if (cursorDate && !cursorDate.success)
      throw new ApiError(400, "INVALID_CURSOR", "Start a new achievement list.");
    return connection.transaction(
      async (session) => {
        const user = await users.findOne(
          { _id: owner, state: "active" },
          {
            projection: { evidenceRevision: 1, achievementRevision: 1 },
            session,
          },
        );
        if (!user) throw unauthorized();
        const revision = user.evidenceRevision ?? 0;
        if (user.achievementRevision !== revision) {
          const awards = await evidence(ownerId, session);
          // Workout and goal writes touch the same user document, so MongoDB retries a stale projection transaction.
          const fence = await users.updateOne(
            {
              _id: owner,
              state: "active",
              evidenceRevision: user.evidenceRevision ?? { $exists: false },
            },
            { $set: { achievementRevision: revision } },
            { session },
          );
          if (!fence.matchedCount)
            throw new ApiError(409, "EVIDENCE_CHANGED", "Training changed. Reload achievements.");
          for (let index = 0; index < awards.length; index += 250) {
            await Award.bulkWrite(
              awards.slice(index, index + 250).map((award) => ({
                updateOne: {
                  filter: { ownerId: owner, achievementKey: award.achievementKey },
                  update: {
                    $set: { ...award, ownerId: owner, evidenceRevision: revision },
                    $setOnInsert: {
                      _id: new Types.ObjectId(
                        createHash("sha256")
                          .update(`${ownerId}:${award.achievementKey}`)
                          .digest("hex")
                          .slice(0, 24),
                      ),
                    },
                  },
                  upsert: true,
                },
              })),
              { session },
            );
          }
          await Award.deleteMany(
            { ownerId: owner, evidenceRevision: { $ne: revision } },
            { session },
          );
        }
        const earnedAt = cursorDate?.success ? new Date(cursorDate.data) : undefined;
        const rows = await Award.find({
          ownerId: owner,
          evidenceRevision: revision,
          ...(query.kind ? { kind: query.kind } : {}),
          ...(after && earnedAt
            ? { $or: [{ earnedAt: { $lt: earnedAt } }, { earnedAt, _id: { $lt: after.id } }] }
            : {}),
        })
          .sort({ earnedAt: -1, _id: -1 })
          .limit(query.limit + 1)
          .maxTimeMS(3_000)
          .session(session)
          .lean();
        const result = page.finish(rows, earnedKey);
        return {
          meta: result.meta,
          data: result.data.map((row): Achievement => ({
            id: row._id.toHexString(),
            name: row.name,
            kind: row.kind,
            achievementKey: row.achievementKey,
            earnedAt: row.earnedAt.toISOString(),
            evidence: row.evidence,
          })),
        };
      },
      { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } },
    );
  }

  return { list };
}
