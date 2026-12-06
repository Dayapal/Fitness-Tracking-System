import { Temporal } from "@js-temporal/polyfill";
import type { Goal, GoalInput } from "@repmetrics/shared/planning";
import { utcBoundary } from "../analytics/calendar.ts";
import { estimateOneRepMax } from "../analytics/metrics.ts";
import type { WorkoutEvidence } from "../analytics/source.ts";
import { ApiError } from "../http-error.ts";
import type { GoalRow } from "./models.ts";

function dates(goal: Pick<GoalInput, "windowStart" | "windowEndExclusive">) {
  return {
    start: Temporal.PlainDate.from(goal.windowStart),
    end: Temporal.PlainDate.from(goal.windowEndExclusive),
  };
}

export function validateGoalWindow(goal: GoalInput) {
  const { start, end } = dates(goal);
  const length = start.until(end).days;
  const bad = (message: string) => {
    throw new ApiError(422, "INVALID_GOAL_WINDOW", message);
  };
  if (length < 1 || length > 366) bad("Choose a goal window between 1 and 366 days.");
  if (goal.type === "weeklyWorkouts" && (start.dayOfWeek !== 1 || length !== 7))
    bad("Weekly workout goals require a full Monday-to-Sunday week.");
  if (goal.type === "monthlyVolume" && (start.day !== 1 || !end.equals(start.add({ months: 1 }))))
    bad("Monthly volume goals require a full calendar month.");
  if (goal.type === "consistencyDays" && goal.target > length)
    bad("The target cannot exceed the number of days in the goal window.");
}

export function goalTracker(goal: GoalRow) {
  const window = dates(goal);
  const from = utcBoundary(window.start, goal.timezone);
  const deadline = utcBoundary(window.end, goal.timezone);
  const to = goal.archivedAt && goal.archivedAt < deadline ? goal.archivedAt : deadline;
  const id = goal._id.toHexString();
  const days = new Set<string>();
  let observedValue = 0;
  let earned: { earnedAt: Date; workoutId: string; setId?: string } | undefined;

  function add(workout: WorkoutEvidence) {
    if (workout.completedAt < from || workout.completedAt >= to) return;
    if (goal.type === "weeklyWorkouts") observedValue++;
    else if (goal.type === "consistencyDays") {
      const local = Temporal.Instant.fromEpochMilliseconds(workout.completedAt.getTime())
        .toZonedDateTimeISO(goal.timezone)
        .toPlainDate()
        .toString();
      days.add(local);
      observedValue = days.size;
    } else {
      for (const entry of workout.exercises) {
        if (goal.exerciseId && !entry.exerciseId.equals(goal.exerciseId)) continue;
        for (const set of entry.sets) {
          if (goal.type === "monthlyVolume") {
            if (entry.snapshot.measurementType === "weighted")
              observedValue += (set.loadGrams ?? 0) * (set.reps ?? 0);
          } else {
            const weighted = entry.snapshot.measurementType === "weighted";
            const load = weighted ? (set.loadGrams ?? 0) : 0;
            const reps = set.reps ?? 0;
            const value =
              goal.type === "exerciseReps"
                ? reps
                : goal.type === "exerciseWeight"
                  ? load
                  : load && reps
                    ? (estimateOneRepMax(load, reps) ?? 0)
                    : 0;
            observedValue = Math.max(observedValue, value);
            if (!earned && observedValue >= goal.target)
              earned = {
                earnedAt: workout.completedAt,
                workoutId: workout._id.toHexString(),
                setId: set.setId,
              };
          }
        }
      }
    }
    if (!earned && observedValue >= goal.target)
      earned = { earnedAt: workout.completedAt, workoutId: workout._id.toHexString() };
  }

  function dto(now: Date): Goal {
    return {
      id,
      name: goal.name,
      type: goal.type,
      target: goal.target,
      timezone: goal.timezone,
      status: goal.archivedAt
        ? "archived"
        : earned
          ? "achieved"
          : now >= deadline
            ? "expired"
            : "active",
      windowStart: goal.windowStart,
      windowEndExclusive: goal.windowEndExclusive,
      observedValue,
      progressPercent: Math.min(100, (observedValue / goal.target) * 100),
      ...(goal.exerciseId ? { exerciseId: goal.exerciseId.toHexString() } : {}),
      ...(goal.exerciseName ? { exerciseName: goal.exerciseName } : {}),
      ...(earned ? { achievedAt: earned.earnedAt.toISOString() } : {}),
      ...(goal.archivedAt ? { archivedAt: goal.archivedAt.toISOString() } : {}),
    };
  }

  return { goal, from, to, add, dto, earned: () => earned };
}
