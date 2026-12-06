import type { AnalyticsMuscles } from "@repmetrics/shared/analytics";
import { Link } from "react-router";
import { muscleLabels } from "../exercises/labels.ts";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { useMuscles } from "./api.ts";
import type { DateRange } from "./api.ts";
import { ChartPanel, DataTable } from "./graph.tsx";
import { PanelError, PanelLoading } from "./panels.tsx";
import { amount, displayWeight, volumeLabel, volumeUnit } from "./presentation.ts";
import type { Units } from "./presentation.ts";
import { dateLabel, shiftDay } from "./range.tsx";

export function MuscleDistribution({
  data,
  units,
  link,
}: {
  data: AnalyticsMuscles["distribution"];
  units: Units;
  link?: string;
}) {
  const groups = data
    .filter(({ workouts }) => workouts > 0)
    .sort(
      (left, right) =>
        right.allocatedVolumeGramReps - left.allocatedVolumeGramReps ||
        right.workouts - left.workouts,
    );
  const slices = groups.filter(({ allocatedVolumeGramReps }) => allocatedVolumeGramReps > 0);
  const total = slices.reduce((sum, group) => sum + group.allocatedVolumeGramReps, 0);
  return (
    <ChartPanel
      title="Muscle distribution"
      description={
        slices[0]
          ? `${muscleLabels[slices[0].muscle]} received the most weighted volume.`
          : "Weighted volume and completed sessions by muscle."
      }
      action={
        link ? (
          <Link className="rounded text-sm font-semibold text-accent hover:underline" to={link}>
            Muscle analytics
          </Link>
        ) : undefined
      }
      plot={
        total
          ? {
              type: "doughnut",
              labels: slices.map(({ muscle }) => muscleLabels[muscle]),
              values: slices.map(({ allocatedVolumeGramReps }) =>
                displayWeight(allocatedVolumeGramReps, units),
              ),
              unit: volumeUnit(units),
              center: volumeLabel(total, units),
            }
          : undefined
      }
      empty={
        groups.length
          ? "Muscles were trained without external resistance volume. See workout counts below."
          : "No completed sets in this period."
      }
      table={
        <DataTable
          title="Muscle distribution"
          headers={["Muscle", `Volume (${volumeUnit(units)})`, "Workouts"]}
          rows={groups.map(({ muscle, allocatedVolumeGramReps, workouts }) => ({
            id: muscle,
            cells: [
              muscleLabels[muscle],
              amount(displayWeight(allocatedVolumeGramReps, units)),
              workouts,
            ],
          }))}
        />
      }
    />
  );
}

export function MusclePanels({ range, muscle }: { range: DateRange; muscle?: string }) {
  const {
    preferences: { units },
  } = useWorkspaceAccount();
  const result = useMuscles(range, muscle);
  if (result.isPending) return <PanelLoading title="muscle analytics" />;
  if (result.isError)
    return (
      <PanelError
        title="Could not load muscle analytics"
        error={result.error}
        retry={() => void result.refetch()}
      />
    );
  const { distribution, weekly } = result.data;
  const unit = volumeUnit(units);
  const trained = distribution.filter(({ workouts }) => workouts > 0);
  const weighted = trained.filter(({ allocatedVolumeGramReps }) => allocatedVolumeGramReps > 0);
  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
      <MuscleDistribution data={distribution} units={units} />
      <ChartPanel
        title="Weekly muscle volume"
        description="Completed weighted volume allocated to each muscle."
        plot={
          weighted.length
            ? {
                type: "bar",
                stacked: true,
                labels: weekly.map(({ from }) => dateLabel(from, "short")),
                unit,
                series: weighted.map(({ muscle }, color) => ({
                  color,
                  label: muscleLabels[muscle],
                  data: weekly.map(({ muscles }) =>
                    displayWeight(
                      muscles.find((item) => item.muscle === muscle)?.allocatedVolumeGramReps ?? 0,
                      units,
                    ),
                  ),
                })),
              }
            : undefined
        }
        empty="No weighted sets in this period."
        table={
          <>
            <p className="py-2 text-xs text-muted">
              One workout can count toward several muscle groups.
            </p>
            <DataTable
              title="Weekly muscle volume"
              headers={["Period", "Muscle", `Volume (${unit})`, "Workouts"]}
              rows={weekly.flatMap(({ from, to, muscles }) =>
                muscles
                  .filter(({ workouts }) => workouts > 0)
                  .map((item) => ({
                    id: `${from}/${item.muscle}`,
                    cells: [
                      `${dateLabel(from)} – ${dateLabel(shiftDay(to, -1))}`,
                      muscleLabels[item.muscle],
                      amount(displayWeight(item.allocatedVolumeGramReps, units)),
                      item.workouts,
                    ],
                  })),
              )}
            />
          </>
        }
      />
    </div>
  );
}
