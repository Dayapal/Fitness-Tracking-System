import type { AnalyticsActivity, RecordEvent } from "@repmetrics/shared/analytics";
import type { ExerciseSnapshot, WorkoutSet, WorkoutSummary } from "@repmetrics/shared/workouts";
import { Types } from "mongoose";
import type { ClientSession, Connection, PipelineStage } from "mongoose";

type Window = { from?: Date; to?: Date };
type EvidenceExercise = {
  exerciseId: Types.ObjectId;
  snapshot: ExerciseSnapshot;
  sets: WorkoutSet[];
};
export type WorkoutEvidence = {
  _id: Types.ObjectId;
  completedAt: Date;
  date: string;
  exercises: EvidenceExercise[];
};
export type ActivityDay = AnalyticsActivity["days"][number];

function match(ownerId: string, { from, to }: Window, exerciseId?: string): PipelineStage.Match {
  return {
    $match: {
      ownerId: new Types.ObjectId(ownerId),
      status: "completed",
      completedAt: { $type: "date", ...(from ? { $gte: from } : {}), ...(to ? { $lt: to } : {}) },
      ...(exerciseId ? { "exercises.exerciseId": new Types.ObjectId(exerciseId) } : {}),
    },
  };
}

function completionDay(timezone: string) {
  return { $dateToString: { date: "$completedAt", format: "%Y-%m-%d", timezone } };
}

function boundedInteger(field: string, min: number, max: number) {
  return {
    $cond: [
      { $isNumber: field },
      {
        $and: [{ $gte: [field, min] }, { $lte: [field, max] }, { $eq: [field, { $trunc: field }] }],
      },
      false,
    ],
  };
}

const measurement = "$$entry.snapshot.measurementType";
const isMeasurement = (value: string) => ({ $eq: [measurement, value] });
const validReps = boundedInteger("$$set.reps", 1, 1000);
const absent = (field: string) => ({ $in: [{ $type: field }, ["missing", "null"]] });
const eligibleSet = {
  $and: [
    { $eq: ["$$set.completed", true] },
    {
      $switch: {
        branches: [
          {
            case: isMeasurement("weighted"),
            then: {
              $and: [
                validReps,
                boundedInteger("$$set.loadGrams", 1, 1_000_000),
                absent("$$set.assistanceGrams"),
                absent("$$set.seconds"),
              ],
            },
          },
          {
            case: isMeasurement("bodyweight"),
            then: {
              $and: [
                validReps,
                absent("$$set.loadGrams"),
                absent("$$set.assistanceGrams"),
                absent("$$set.seconds"),
              ],
            },
          },
          {
            case: isMeasurement("assisted"),
            then: {
              $and: [
                validReps,
                boundedInteger("$$set.assistanceGrams", 0, 1_000_000),
                absent("$$set.loadGrams"),
                absent("$$set.seconds"),
              ],
            },
          },
          {
            case: isMeasurement("timed"),
            then: {
              $and: [
                boundedInteger("$$set.seconds", 1, 86_400),
                absent("$$set.reps"),
                absent("$$set.loadGrams"),
                absent("$$set.assistanceGrams"),
              ],
            },
          },
        ],
        default: false,
      },
    },
  ],
};

function evidenceEntries(exerciseId?: string, weightedOnly = false) {
  return {
    $map: {
      input: {
        $filter: {
          input: { $ifNull: ["$exercises", []] },
          as: "entry",
          cond: {
            $and: [
              ...(exerciseId
                ? [{ $eq: ["$$entry.exerciseId", new Types.ObjectId(exerciseId)] }]
                : []),
              ...(weightedOnly ? [isMeasurement("weighted")] : []),
            ],
          },
        },
      },
      as: "entry",
      in: {
        exerciseId: "$$entry.exerciseId",
        snapshot: "$$entry.snapshot",
        sets: {
          $map: {
            input: {
              $filter: { input: { $ifNull: ["$$entry.sets", []] }, as: "set", cond: eligibleSet },
            },
            as: "set",
            in: {
              setId: "$$set.setId",
              completed: "$$set.completed",
              reps: "$$set.reps",
              loadGrams: "$$set.loadGrams",
              assistanceGrams: "$$set.assistanceGrams",
              seconds: "$$set.seconds",
            },
          },
        },
      },
    },
  };
}

const metricFields = {
  weightedSets: ["weighted", 1],
  weightedReps: ["weighted", "$$set.reps"],
  bodyweightSets: ["bodyweight", 1],
  bodyweightReps: ["bodyweight", "$$set.reps"],
  assistedSets: ["assisted", 1],
  assistedReps: ["assisted", "$$set.reps"],
  timedSets: ["timed", 1],
  timedSeconds: ["timed", "$$set.seconds"],
} as const;

function setValues(kind: string, value: unknown) {
  return {
    $map: {
      input: { $filter: { input: "$exercises", as: "entry", cond: isMeasurement(kind) } },
      as: "entry",
      in: { $map: { input: "$$entry.sets", as: "set", in: value } },
    },
  };
}

function perWorkoutSum(kind: string, value: unknown) {
  return {
    $sum: { $map: { input: setValues(kind, value), as: "values", in: { $sum: "$$values" } } },
  };
}

const perWorkoutMetrics = Object.fromEntries(
  Object.entries(metricFields).map(([key, [kind, value]]) => [key, perWorkoutSum(kind, value)]),
);
const sumMetricsByDate = Object.fromEntries(
  Object.keys(metricFields).map((key) => [key, { $sum: `$${key}` }]),
);
const projectDayMetrics = Object.fromEntries(
  Object.keys(metricFields).map((key) => [key, `$${key}`]),
);

export function createAnalyticsSource(connection: Connection) {
  if (!connection.db) throw new Error("Analytics requires an open database.");
  const workouts = connection.db.collection("workouts");
  const users = connection.db.collection<{ _id: Types.ObjectId; evidenceRevision?: number }>(
    "users",
  );
  const maxTimeMS = 8_000;

  return {
    withSnapshot: <T>(read: (session: ClientSession) => Promise<T>) =>
      connection.getClient().withSession({ snapshot: true }, read),
    async ownerEvidenceRevision(ownerId: string, session: ClientSession) {
      const user = await users.findOne(
        { _id: new Types.ObjectId(ownerId), state: "active" },
        { projection: { evidenceRevision: 1 }, session },
      );
      return user ? (user.evidenceRevision ?? 0) : undefined;
    },
    days(ownerId: string, window: Window, timezone: string, session?: ClientSession) {
      return workouts
        .aggregate<ActivityDay>(
          [
            match(ownerId, window),
            {
              $project: {
                date: completionDay(timezone),
                durationSeconds: 1,
                exercises: evidenceEntries(),
              },
            },
            {
              $project: {
                date: 1,
                durationSeconds: 1,
                volumeGramReps: perWorkoutSum("weighted", {
                  $multiply: ["$$set.loadGrams", "$$set.reps"],
                }),
                minimumAssistanceGrams: {
                  $min: {
                    $map: {
                      input: setValues("assisted", "$$set.assistanceGrams"),
                      as: "values",
                      in: { $min: "$$values" },
                    },
                  },
                },
                ...perWorkoutMetrics,
              },
            },
            {
              $group: {
                _id: "$date",
                workouts: { $sum: 1 },
                durationSeconds: { $sum: "$durationSeconds" },
                volumeGramReps: { $sum: "$volumeGramReps" },
                minimumAssistanceGrams: { $min: "$minimumAssistanceGrams" },
                ...sumMetricsByDate,
              },
            },
            {
              $project: {
                _id: 0,
                date: "$_id",
                workouts: 1,
                durationSeconds: 1,
                volumeGramReps: 1,
                measurements: {
                  ...projectDayMetrics,
                  minimumAssistanceGrams: "$minimumAssistanceGrams",
                },
              },
            },
          ],
          { maxTimeMS, ...(session ? { session } : {}) },
        )
        .toArray();
    },
    async trainingDates(ownerId: string, to: Date, timezone: string, session: ClientSession) {
      const rows = await workouts
        .aggregate<{ _id: string }>(
          [
            match(ownerId, { to }),
            { $group: { _id: completionDay(timezone) } },
            { $sort: { _id: 1 } },
          ],
          { maxTimeMS, session },
        )
        .toArray();
      return rows.map(({ _id }) => _id);
    },
    evidence(
      ownerId: string,
      window: Window,
      timezone: string,
      options: {
        exerciseId?: string | undefined;
        weightedOnly?: boolean;
        session?: ClientSession;
      } = {},
    ) {
      return workouts.aggregate<WorkoutEvidence>(
        [
          match(ownerId, window, options.exerciseId),
          { $sort: { completedAt: 1, _id: 1 } },
          {
            $project: {
              completedAt: 1,
              date: completionDay(timezone),
              exercises: evidenceEntries(options.exerciseId, options.weightedOnly),
            },
          },
        ],
        { maxTimeMS, ...(options.session ? { session: options.session } : {}), batchSize: 64 },
      );
    },
    async maximumLoads(ownerId: string, exerciseId?: string): Promise<RecordEvent[]> {
      const rows = await workouts
        .aggregate<{
          _id: Types.ObjectId;
          best: {
            workoutId: Types.ObjectId;
            name: string;
            completedAt: Date;
            setId: string;
            loadGrams: number;
          };
        }>(
          [
            match(ownerId, {}, exerciseId),
            { $project: { completedAt: 1, exercises: evidenceEntries(exerciseId, true) } },
            { $unwind: { path: "$exercises", includeArrayIndex: "entryOrder" } },
            {
              $set: {
                candidate: {
                  $reduce: {
                    input: "$exercises.sets",
                    initialValue: null,
                    in: {
                      $cond: [
                        { $gt: ["$$this.loadGrams", { $ifNull: ["$$value.loadGrams", 0] }] },
                        "$$this",
                        "$$value",
                      ],
                    },
                  },
                },
              },
            },
            { $match: { candidate: { $ne: null } } },
            {
              $group: {
                _id: "$exercises.exerciseId",
                best: {
                  $top: {
                    sortBy: {
                      "candidate.loadGrams": -1,
                      completedAt: 1,
                      _id: 1,
                      entryOrder: 1,
                    },
                    output: {
                      workoutId: "$_id",
                      completedAt: "$completedAt",
                      name: "$exercises.snapshot.name",
                      setId: "$candidate.setId",
                      loadGrams: "$candidate.loadGrams",
                    },
                  },
                },
              },
            },
          ],
          { maxTimeMS },
        )
        .toArray();
      return rows.map(({ _id, best }) => ({
        exerciseId: _id.toHexString(),
        exerciseName: best.name,
        kind: "maxLoad",
        workoutId: best.workoutId.toHexString(),
        occurredAt: best.completedAt.toISOString(),
        value: best.loadGrams,
        estimated: false,
        ...(best.setId ? { setId: best.setId } : {}),
      }));
    },
    async recent(
      ownerId: string,
      window: Window,
      session: ClientSession,
    ): Promise<WorkoutSummary[]> {
      const rows = await workouts
        .aggregate<{
          _id: Types.ObjectId;
          title: string;
          startedAt: Date;
          completedAt: Date;
          durationSeconds: number | null;
          exerciseCount: number;
        }>(
          [
            match(ownerId, window),
            { $sort: { completedAt: -1, _id: -1 } },
            { $limit: 3 },
            {
              $project: {
                title: 1,
                startedAt: 1,
                completedAt: 1,
                durationSeconds: { $ifNull: ["$durationSeconds", null] },
                exerciseCount: { $size: { $ifNull: ["$exercises", []] } },
              },
            },
          ],
          { maxTimeMS, session },
        )
        .toArray();
      return rows.map(({ _id, startedAt, completedAt, ...rest }) => ({
        id: _id.toHexString(),
        startedAt: startedAt.toISOString(),
        completedAt: completedAt.toISOString(),
        ...rest,
      }));
    },
  };
}
