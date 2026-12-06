import type { Goal } from "@repmetrics/shared/planning";
import { Link } from "react-router";
import { amount, volumeLabel, weightLabel } from "../analytics/presentation.ts";
import type { Units } from "../analytics/presentation.ts";
import { dateLabel, shiftDay } from "../analytics/range.tsx";

export const goalLabels: Record<Goal["type"], string> = {
  weeklyWorkouts: "Weekly workouts",
  monthlyVolume: "Monthly training volume",
  exerciseWeight: "Target lifting weight",
  exerciseReps: "Target repetitions",
  consistencyDays: "Active training days",
  exerciseStrength: "Estimated one-rep max",
};
export const statuses: Record<Goal["status"], string> = {
  active: "Active",
  achieved: "Achieved",
  expired: "Expired",
  archived: "Archived",
};

export function goalValue(type: Goal["type"], value: number, units: Units) {
  switch (type) {
    case "monthlyVolume":
      return volumeLabel(value, units);
    case "exerciseWeight":
    case "exerciseStrength":
      return weightLabel(value, units);
    case "weeklyWorkouts":
      return `${amount(value)} ${value === 1 ? "workout" : "workouts"}`;
    case "exerciseReps":
      return `${amount(value)} ${value === 1 ? "rep" : "reps"}`;
    case "consistencyDays":
      return `${amount(value)} ${value === 1 ? "day" : "days"}`;
  }
}

export function GoalProgress({ goal, units, link }: { goal: Goal; units: Units; link?: boolean }) {
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold wrap-anywhere">
            {link ? (
              <Link to={`/app/goals/${goal.id}`} className="rounded text-accent hover:underline">
                {goal.name}
              </Link>
            ) : (
              goal.name
            )}
          </h3>
          <p className="text-xs text-muted wrap-anywhere">
            {goalLabels[goal.type]}
            {goal.exerciseName ? ` · ${goal.exerciseName}` : ""}
          </p>
        </div>
        <span className="rounded-md bg-selected px-2 py-1 text-xs font-semibold text-accent">
          {statuses[goal.status]}
        </span>
      </div>
      <progress
        aria-label={`${goal.name} progress`}
        value={goal.progressPercent}
        max={100}
        className="h-2.5 w-full overflow-hidden rounded-full accent-accent"
      />
      <div className="flex flex-wrap justify-between gap-2 text-sm tabular-nums">
        <span>
          {goalValue(goal.type, goal.observedValue, units)} /{" "}
          {goalValue(goal.type, goal.target, units)}
        </span>
        <strong>{amount(goal.progressPercent)}%</strong>
      </div>
      <p className="text-xs text-muted">
        Through {dateLabel(shiftDay(goal.windowEndExclusive, -1))} ·{" "}
        {goal.timezone.replaceAll("_", " ")}
      </p>
    </div>
  );
}
