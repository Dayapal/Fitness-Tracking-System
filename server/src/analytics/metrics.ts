import { muscles } from "@repmetrics/shared";
import type { AnalyticsMuscles, AnalyticsStrength } from "@repmetrics/shared/analytics";
import type { ExerciseSnapshot } from "@repmetrics/shared/workouts";
import type { ActivityDay, WorkoutEvidence } from "./source.ts";

type Muscle = (typeof muscles)[number];
type MuscleMetric = AnalyticsMuscles["distribution"][number];
type StrengthPoint = AnalyticsStrength["points"][number];

export const emptyMeasurements = (): ActivityDay["measurements"] => ({
  weightedSets: 0,
  weightedReps: 0,
  bodyweightSets: 0,
  bodyweightReps: 0,
  assistedSets: 0,
  assistedReps: 0,
  minimumAssistanceGrams: null,
  timedSets: 0,
  timedSeconds: 0,
});

export const emptyTotals = () => ({ workouts: 0, volumeGramReps: 0, durationSeconds: 0 });

export function sumDays(days: Iterable<ActivityDay>) {
  const totals = emptyTotals();
  const measurements = emptyMeasurements();
  for (const day of days) {
    totals.workouts += day.workouts;
    totals.volumeGramReps += day.volumeGramReps;
    totals.durationSeconds += day.durationSeconds;
    const { minimumAssistanceGrams, ...counts } = day.measurements;
    for (const name of Object.keys(counts) as (keyof typeof counts)[])
      measurements[name] += counts[name];
    if (minimumAssistanceGrams !== null) {
      measurements.minimumAssistanceGrams = Math.min(
        measurements.minimumAssistanceGrams ?? minimumAssistanceGrams,
        minimumAssistanceGrams,
      );
    }
  }
  return { totals, measurements };
}

export function estimateOneRepMax(loadGrams: number, reps: number) {
  if (reps === 1) return loadGrams;
  return reps <= 10 ? (loadGrams * (30 + reps)) / 30 : null;
}

export function emptyStrengthPoint(date: string): StrengthPoint {
  return {
    date,
    observations: 0,
    volumeGramReps: 0,
    maxLoadGrams: null,
    estimatedOneRepMaxGrams: null,
    maxLoadSource: null,
    estimatedOneRepMaxSource: null,
  };
}

export function addStrength(point: StrengthPoint, workout: WorkoutEvidence) {
  for (const exercise of workout.exercises) {
    for (const { setId, loadGrams, reps } of exercise.sets) {
      if (loadGrams === undefined || reps === undefined) continue;
      const origin = { workoutId: workout._id.toHexString(), setId };
      point.observations += 1;
      point.volumeGramReps += loadGrams * reps;
      if (point.maxLoadGrams === null || loadGrams > point.maxLoadGrams) {
        point.maxLoadGrams = loadGrams;
        point.maxLoadSource = origin;
      }
      const estimate = estimateOneRepMax(loadGrams, reps);
      if (
        estimate !== null &&
        (point.estimatedOneRepMaxGrams === null || estimate > point.estimatedOneRepMaxGrams)
      ) {
        point.estimatedOneRepMaxGrams = estimate;
        point.estimatedOneRepMaxSource = origin;
      }
    }
  }
}

export function allocateVolume(volume: number, snapshot: ExerciseSnapshot) {
  const { primaryMuscle } = snapshot;
  const secondary = [
    ...new Set(snapshot.secondaryMuscles.filter((muscle) => muscle !== primaryMuscle)),
  ];
  if (!secondary.length) return [{ muscle: primaryMuscle, volume }];
  const primaryShare = Math.floor((volume * 7) / 10);
  const secondaryShare = Math.floor((volume * 3) / (10 * secondary.length));
  const groups = [
    { muscle: primaryMuscle, volume: primaryShare },
    ...secondary.map((muscle) => ({ muscle, volume: secondaryShare })),
  ].sort((left, right) => (left.muscle < right.muscle ? -1 : 1));
  const leftover = volume - primaryShare - secondary.length * secondaryShare;
  for (const group of groups.slice(0, leftover)) group.volume += 1;
  return groups;
}

export function workoutMuscles(workout: WorkoutEvidence) {
  const totals = new Map<Muscle, number>();
  for (const { snapshot, sets } of workout.exercises) {
    for (const { loadGrams, reps } of sets) {
      const volume =
        snapshot.measurementType === "weighted" && loadGrams !== undefined && reps !== undefined
          ? loadGrams * reps
          : 0;
      for (const group of allocateVolume(volume, snapshot))
        totals.set(group.muscle, (totals.get(group.muscle) ?? 0) + group.volume);
    }
  }
  return totals;
}

export function emptyMuscles(filter?: Muscle) {
  return new Map<Muscle, MuscleMetric>(
    (filter ? [filter] : muscles).map((muscle) => [
      muscle,
      { muscle, allocatedVolumeGramReps: 0, workouts: 0 },
    ]),
  );
}

export function addMuscleWorkout(
  totals: Map<Muscle, MuscleMetric>,
  workout: ReturnType<typeof workoutMuscles>,
) {
  for (const [muscle, volume] of workout) {
    const metric = totals.get(muscle);
    if (!metric) continue;
    metric.workouts += 1;
    metric.allocatedVolumeGramReps += volume;
  }
}
