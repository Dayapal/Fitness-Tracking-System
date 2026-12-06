import { createHash } from "node:crypto";
import { recordEventSchema } from "@repmetrics/shared/analytics";
import type { RecordEvent, RecordsQuery, RecordsResponse } from "@repmetrics/shared/analytics";
import { z } from "zod";
import { ApiError } from "../http-error.ts";
import { estimateOneRepMax } from "./metrics.ts";
import type { WorkoutEvidence } from "./source.ts";

function bucketKey(event: RecordEvent) {
  return `${event.exerciseId}/${event.kind}/${event.weightBucketGrams ?? 0}`;
}

export function recordCandidates(workout: WorkoutEvidence) {
  const candidates = new Map<string, RecordEvent>();
  const workoutVolumes = new Map<
    string,
    Pick<RecordEvent, "exerciseName" | "exerciseId" | "value">
  >();
  function add(event: RecordEvent) {
    const key = bucketKey(event);
    const existing = candidates.get(key);
    if (!existing || event.value > existing.value) candidates.set(key, event);
  }

  const workoutId = workout._id.toHexString();
  const occurredAt = workout.completedAt.toISOString();
  for (const { exerciseId: objectId, snapshot, sets } of workout.exercises) {
    if (snapshot.measurementType !== "weighted") continue;
    const exerciseId = objectId.toHexString();
    for (const { setId, loadGrams, reps } of sets) {
      if (loadGrams === undefined || reps === undefined) continue;
      const provenance = {
        workoutId,
        occurredAt,
        exerciseId,
        exerciseName: snapshot.name,
        setId,
        estimated: false,
      };
      const volume = loadGrams * reps;
      const priorVolume = workoutVolumes.get(exerciseId);
      if (priorVolume) priorVolume.value += volume;
      else
        workoutVolumes.set(exerciseId, { exerciseId, exerciseName: snapshot.name, value: volume });
      add({ ...provenance, kind: "maxLoad", value: loadGrams });
      add({ ...provenance, kind: "maxRepsAtLoad", weightBucketGrams: loadGrams, value: reps });
      add({ ...provenance, kind: "bestSetVolume", value: volume });
      const estimate = estimateOneRepMax(loadGrams, reps);
      if (estimate !== null)
        add({ ...provenance, kind: "estimatedOneRepMax", value: estimate, estimated: true });
    }
  }
  for (const evidence of workoutVolumes.values())
    add({ ...evidence, workoutId, occurredAt, kind: "bestWorkoutVolume", estimated: false });
  return candidates;
}

export function replayWorkout(
  workout: WorkoutEvidence,
  best: Map<string, RecordEvent>,
  kind?: RecordEvent["kind"],
) {
  const improvements: RecordEvent[] = [];
  for (const [key, event] of recordCandidates(workout)) {
    if (kind && kind !== event.kind) continue;
    const existing = best.get(key);
    if (existing && event.value <= existing.value) continue;
    best.set(key, event);
    improvements.push(event);
  }
  return improvements;
}

const orderKey = recordEventSchema.pick({
  occurredAt: true,
  workoutId: true,
  exerciseId: true,
  kind: true,
  weightBucketGrams: true,
});
type OrderKey = z.infer<typeof orderKey>;
const cursorSchema = z.strictObject({
  version: z.literal(1),
  scope: z.string().length(64),
  key: orderKey,
});
const compare = (left: string, right: string) => (left === right ? 0 : left < right ? -1 : 1);

export function compareEvents(left: OrderKey, right: OrderKey) {
  return (
    compare(right.occurredAt, left.occurredAt) ||
    compare(right.workoutId, left.workoutId) ||
    compare(left.exerciseId, right.exerciseId) ||
    compare(left.kind, right.kind) ||
    (left.weightBucketGrams ?? 0) - (right.weightBucketGrams ?? 0)
  );
}

export function recordPage(query: RecordsQuery, scopeParts: unknown[]) {
  const scope = createHash("sha256").update(JSON.stringify(scopeParts)).digest("hex");
  let after: OrderKey | undefined;
  if (query.cursor !== undefined) {
    try {
      if (!/^[A-Za-z0-9_-]+$/.test(query.cursor)) throw new Error("Invalid cursor encoding.");
      const parsed = cursorSchema.parse(
        JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8")),
      );
      if (parsed.scope !== scope) throw new Error("Incompatible cursor.");
      after = parsed.key;
    } catch {
      throw new ApiError(400, "INVALID_CURSOR", "Start a new search to use these filters.");
    }
  }

  const candidates: RecordEvent[] = [];
  function collect(events: Iterable<RecordEvent>) {
    for (const event of events) {
      if (!after || compareEvents(event, after) > 0) candidates.push(event);
    }
    candidates.sort(compareEvents);
    candidates.length = Math.min(candidates.length, query.limit + 1);
  }

  function finish(): RecordsResponse {
    const data = candidates.slice(0, query.limit);
    const last = data.at(-1);
    const nextCursor =
      candidates.length > query.limit && last
        ? Buffer.from(
            JSON.stringify({
              version: 1,
              scope,
              key: {
                occurredAt: last.occurredAt,
                workoutId: last.workoutId,
                exerciseId: last.exerciseId,
                kind: last.kind,
                weightBucketGrams: last.weightBucketGrams,
              },
            }),
          ).toString("base64url")
        : null;
    return { data, meta: { limit: query.limit, hasMore: nextCursor !== null, nextCursor } };
  }

  return { collect, finish };
}
