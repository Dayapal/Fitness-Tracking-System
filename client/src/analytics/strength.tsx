import { Link } from "react-router";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { Label, NativeSelect } from "../ui/form.tsx";
import { ErrorNotice } from "../ui/states.tsx";
import { getAuthErrorMessage } from "../auth/api.ts";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { useRecords, useStrength } from "./api.ts";
import type { DateRange } from "./api.ts";
import { ChartPanel, ChartSkeleton, DataTable } from "./graph.tsx";
import { PanelError, PanelLoading } from "./panels.tsx";
import { displayWeight, loadUnit, weightLabel, volumeLabel } from "./presentation.ts";
import { dateLabel } from "./range.tsx";

export function StrengthPanel({
  range,
  exerciseId,
  onExercise,
  link,
}: {
  range: DateRange;
  exerciseId?: string;
  onExercise: (exercise: string) => void;
  link?: string;
}) {
  const {
    preferences: { units },
  } = useWorkspaceAccount();
  const exercises = useRecords({ kind: "maxLoad" }, undefined, 100);
  const options = exercises.data?.pages.flatMap(({ data }) => data) ?? [];
  const selected = exerciseId ?? options[0]?.exerciseId;
  const hasSelected = options.some(({ exerciseId: id }) => id === selected);
  const strength = useStrength(range, selected);
  if (exercises.isPending) return <PanelLoading title="strength exercises" />;
  if (exercises.isError && !exercises.data)
    return (
      <PanelError
        title="Could not load strength exercises"
        error={exercises.error}
        retry={() => void exercises.refetch()}
      />
    );
  if (!selected)
    return (
      <Card aria-label="Strength progression">
        <CardTitle>Strength progression</CardTitle>
        <p className="mt-2 text-sm text-muted">
          Log a completed weighted set to see strength trends.
        </p>
      </Card>
    );
  const points = strength.data?.points ?? [];
  const unit = loadUnit(units);
  const chooser = (
    <div className="grid min-w-0 gap-2 sm:max-w-xs">
      <Label>
        Exercise{" "}
        <NativeSelect
          className="mt-1"
          value={selected}
          onChange={(event) => onExercise(event.currentTarget.value)}
        >
          {!hasSelected && <option value={selected}>Selected exercise</option>}
          {options.map((record) => (
            <option key={record.exerciseId} value={record.exerciseId}>
              {record.exerciseName}
            </option>
          ))}
        </NativeSelect>
      </Label>
      {exercises.hasNextPage && (
        <Button
          variant="quiet"
          disabled={exercises.isFetchingNextPage}
          onClick={() => void exercises.fetchNextPage()}
        >
          {exercises.isFetchNextPageError ? "Retry exercise list" : "Load more exercises"}
        </Button>
      )}
      {link && (
        <Link className="w-fit rounded text-sm font-semibold text-accent hover:underline" to={link}>
          Strength analytics
        </Link>
      )}
    </div>
  );
  return (
    <ChartPanel
      title="Strength progression"
      description="Heaviest daily set and estimated one-rep max. Missing days appear as gaps."
      action={chooser}
      status={
        strength.isPending ? (
          <ChartSkeleton label="Loading strength…" />
        ) : strength.isError ? (
          <div className="grid justify-items-start gap-3">
            <ErrorNotice>
              Could not load strength. {getAuthErrorMessage(strength.error)}
            </ErrorNotice>
            <Button variant="secondary" onClick={() => void strength.refetch()}>
              Try again
            </Button>
          </div>
        ) : undefined
      }
      plot={
        points.some(({ observations }) => observations > 0)
          ? {
              type: "line",
              labels: points.map(({ date }) => dateLabel(date, "short")),
              unit,
              series: [
                {
                  label: "Heaviest load",
                  color: 0,
                  data: points.map(({ maxLoadGrams }) =>
                    maxLoadGrams === null ? null : displayWeight(maxLoadGrams, units),
                  ),
                },
                {
                  label: "Estimated 1RM",
                  color: 2,
                  dashed: true,
                  data: points.map(({ estimatedOneRepMaxGrams }) =>
                    estimatedOneRepMaxGrams === null
                      ? null
                      : displayWeight(estimatedOneRepMaxGrams, units),
                  ),
                },
              ],
            }
          : undefined
      }
      empty="No completed weighted sets for this exercise in this period."
      table={
        strength.data && (
          <DataTable
            title="Strength progression"
            headers={["Day", "Heaviest load", "Estimated 1RM", "Volume", "Sets"]}
            rows={points.map((item) => ({
              id: item.date,
              cells: [
                dateLabel(item.date),
                item.maxLoadGrams === null || !item.maxLoadSource ? (
                  "—"
                ) : (
                  <Link
                    className="rounded text-accent underline-offset-4 hover:underline"
                    aria-label={`${weightLabel(item.maxLoadGrams, units)}, open heaviest set workout`}
                    to={`/app/workouts/${item.maxLoadSource.workoutId}`}
                  >
                    {weightLabel(item.maxLoadGrams, units)}
                  </Link>
                ),
                item.estimatedOneRepMaxGrams === null || !item.estimatedOneRepMaxSource ? (
                  "—"
                ) : (
                  <Link
                    className="rounded text-accent underline-offset-4 hover:underline"
                    aria-label={`${weightLabel(item.estimatedOneRepMaxGrams, units)}, open estimated 1RM workout`}
                    to={`/app/workouts/${item.estimatedOneRepMaxSource.workoutId}`}
                  >
                    {weightLabel(item.estimatedOneRepMaxGrams, units)}
                  </Link>
                ),
                volumeLabel(item.volumeGramReps, units),
                item.observations,
              ],
            }))}
          />
        )
      }
    />
  );
}
