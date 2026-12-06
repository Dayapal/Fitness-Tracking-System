import { loadGramsTo, workoutLimits } from "@repmetrics/shared/workouts";
import type { WorkoutMeasurement, WorkoutSet } from "@repmetrics/shared/workouts";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
import { measurementLabels } from "../exercises/labels.ts";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { Input } from "../ui/form.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { previousPerformance, workoutKeys } from "./api.ts";
import { emptySet, setPayload } from "./draft.ts";
import type { DraftEntry, DraftSet, UnitSystem } from "./draft.ts";
import { formatDuration } from "./timer.tsx";

export function weightUnit(units: UnitSystem) {
  return units === "metric" ? "kg" : "lb";
}

export function describeSet(set: WorkoutSet, kind: WorkoutMeasurement, units: UnitSystem) {
  const reps =
    set.reps === undefined ? "Reps unset" : `${set.reps} ${set.reps === 1 ? "rep" : "reps"}`;
  if (kind === "timed")
    return set.seconds === undefined ? "Duration unset" : formatDuration(set.seconds);
  const grams = kind === "weighted" ? set.loadGrams : set.assistanceGrams;
  const suffix = kind === "assisted" ? " assistance" : "";
  return grams === undefined
    ? reps
    : `${reps} · ${Number(loadGramsTo(grams, units).toFixed(3))} ${weightUnit(units)}${suffix}`;
}

function HistoryPreview({ entry, units }: { entry: DraftEntry; units: UnitSystem }) {
  const { ownerId, accessToken, preferences } = useWorkspaceAccount();
  const [expanded, setExpanded] = useState(false);
  const history = useQuery({
    queryKey: [...workoutKeys.performance(ownerId), entry.exerciseId],
    enabled: expanded,
    queryFn: ({ signal }) => previousPerformance(accessToken, entry.exerciseId, signal),
  });
  return (
    <details
      className="rounded-md border border-border p-2.5 text-sm"
      onToggle={(event) => setExpanded(event.currentTarget.open)}
    >
      <summary className="cursor-pointer font-medium">Previous performance</summary>
      {expanded && (
        <div className="mt-2 space-y-2">
          {history.isPending && <LoadingState />}
          {history.isError && <ErrorNotice>{getAuthErrorMessage(history.error)}</ErrorNotice>}
          {history.isSuccess && history.data.length === 0 && (
            <p className="text-muted">No completed sets for this exercise yet.</p>
          )}
          {history.data?.map((record) => (
            <div key={record.workoutId} className="rounded-md bg-surface p-2">
              <Link
                to={`/app/workouts/${record.workoutId}`}
                className="font-semibold text-accent hover:underline"
              >
                {record.title}
              </Link>
              <p className="text-xs text-muted">
                {new Intl.DateTimeFormat(undefined, {
                  dateStyle: "medium",
                  timeZone: preferences.timezone,
                }).format(new Date(record.completedAt))}
              </p>
              <ul className="mt-1 space-y-1">
                {record.exercises.flatMap((group) =>
                  group.sets.map((set) => (
                    <li key={set.setId}>
                      {describeSet(set, group.snapshot.measurementType, units)}
                    </li>
                  )),
                )}
              </ul>
            </div>
          ))}
        </div>
      )}
    </details>
  );
}

export function ExerciseSets({
  entry,
  units,
  locked,
  capped,
  active,
  onChange,
  onRemove,
  onRest,
}: {
  entry: DraftEntry;
  units: UnitSystem;
  locked: boolean;
  capped: boolean;
  active: boolean;
  onChange: (recipe: (entry: DraftEntry) => DraftEntry) => void;
  onRemove: () => void;
  onRest: (seconds: number) => void;
}) {
  const [message, setMessage] = useState<string>();
  const kind = entry.snapshot.measurementType;
  function updateSet(id: string, patch: Partial<DraftSet>) {
    setMessage(undefined);
    onChange((current) => ({
      ...current,
      sets: current.sets.map((set) => (set.setId === id ? { ...set, ...patch } : set)),
    }));
  }
  const fields = [
    ...(kind === "timed"
      ? [{ key: "seconds", label: "Duration (seconds)", max: 86400 } as const]
      : [{ key: "reps", label: "Reps", max: 1000 } as const]),
    ...(kind === "weighted" || kind === "assisted"
      ? [
          {
            key: "weight",
            label: `${kind === "weighted" ? "Load" : "Assistance"} (${weightUnit(units)})`,
            max: units === "metric" ? 1000 : 2204.623,
          } as const,
        ]
      : []),
    { key: "restSeconds", label: "Rest (seconds)", max: 3600 } as const,
    { key: "rpe", label: "RPE (1–10)", max: 10 } as const,
  ];

  return (
    <Card className="space-y-4" aria-label={entry.snapshot.name}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="wrap-anywhere">{entry.snapshot.name}</CardTitle>
          <p className="text-sm text-muted">{measurementLabels[kind]}</p>
        </div>
        <Button
          disabled={locked}
          variant="quiet"
          size="icon"
          aria-label={`Remove ${entry.snapshot.name}`}
          onClick={onRemove}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </header>
      {active && <HistoryPreview entry={entry} units={units} />}
      <div className="space-y-3">
        {entry.sets.map((set, index) => (
          <fieldset
            disabled={locked}
            className="min-w-0 rounded-md border border-border bg-surface p-3"
            key={set.setId}
          >
            <legend className="px-1 text-sm font-semibold">Set {index + 1}</legend>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
              {fields.map(({ key, label, max }) => (
                <label className="min-w-0 text-xs font-medium text-muted" key={key}>
                  {label}
                  <Input
                    className="mt-1 tabular-nums"
                    type="number"
                    inputMode={key === "weight" || key === "rpe" ? "decimal" : "numeric"}
                    step={key === "weight" || key === "rpe" ? "any" : "1"}
                    min={
                      key === "restSeconds" || (key === "weight" && kind === "assisted")
                        ? 0
                        : key === "weight"
                          ? 0.001
                          : 1
                    }
                    max={max}
                    value={set[key]}
                    onChange={(event) => updateSet(set.setId, { [key]: event.target.value })}
                  />
                </label>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  className="size-4 accent-accent"
                  checked={set.completed}
                  onChange={(event) => {
                    const completed = event.target.checked;
                    if (completed) {
                      const result = setPayload({ ...set, completed }, kind, units);
                      if ("error" in result) {
                        setMessage(`Set ${index + 1}. ${result.error}`);
                        return;
                      }
                      if (active && result.data.restSeconds) onRest(result.data.restSeconds);
                    }
                    updateSet(set.setId, { completed });
                  }}
                />{" "}
                Complete set {index + 1}
              </label>
              <Button
                variant="quiet"
                size="icon"
                aria-label={`Remove set ${index + 1}`}
                onClick={() =>
                  onChange((current) => ({
                    ...current,
                    sets: current.sets.filter((item) => item.setId !== set.setId),
                  }))
                }
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </div>
          </fieldset>
        ))}
      </div>
      {message && <ErrorNotice>{message}</ErrorNotice>}
      <Button
        variant="secondary"
        disabled={locked || capped || entry.sets.length >= workoutLimits.setsPerExercise}
        onClick={() => onChange((current) => ({ ...current, sets: [...current.sets, emptySet()] }))}
      >
        <Plus aria-hidden="true" /> Add set
      </Button>
    </Card>
  );
}
