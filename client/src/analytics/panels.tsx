import { Activity, ArrowUpRight, ChartNoAxesCombined, Timer, Trophy, Zap } from "lucide-react";
import type { AnalyticsOverview } from "@repmetrics/shared/analytics";
import { Link } from "react-router";
import { memo, useState } from "react";
import { getAuthErrorMessage } from "../auth/api.ts";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { ErrorNotice } from "../ui/states.tsx";
import { NativeSelect, Label } from "../ui/form.tsx";
import { ChartPanel, ChartSkeleton, DataTable } from "./graph.tsx";
import { amount, displayWeight, durationLabel, volumeLabel, volumeUnit } from "./presentation.ts";
import type { Units } from "./presentation.ts";
import { dateLabel, shiftDay } from "./range.tsx";

export function PanelLoading({ title }: { title: string }) {
  return (
    <Card>
      <ChartSkeleton label={`Loading ${title}…`} />
    </Card>
  );
}

export function PanelError({
  error,
  retry,
  title,
}: {
  error: unknown;
  retry: () => void;
  title: string;
}) {
  return (
    <Card aria-label={title} className="space-y-3">
      <ErrorNotice>
        {title}. {getAuthErrorMessage(error)}
      </ErrorNotice>
      <Button variant="secondary" onClick={retry}>
        Try again
      </Button>
    </Card>
  );
}

export function Kpis({ data, units }: { data: AnalyticsOverview; units: Units }) {
  const stats = [
    {
      title: "Workouts",
      value: amount(data.totals.workouts),
      Icon: Activity,
      detail: changeLabel(data.previousPeriod.workouts.percentChange),
    },
    {
      title: "Training volume",
      value: volumeLabel(data.totals.volumeGramReps, units),
      Icon: ChartNoAxesCombined,
      detail: changeLabel(data.previousPeriod.volumeGramReps.percentChange),
    },
    {
      title: "Training time",
      value: durationLabel(data.totals.durationSeconds),
      Icon: Timer,
      detail: "Completed sessions",
    },
    {
      title: "Records set",
      value: amount(data.totals.recordEvents),
      Icon: Trophy,
      detail: "In selected period",
    },
    {
      title: "Current streak",
      value: dayCount(data.streaks.currentDays),
      Icon: Zap,
      detail: "As of today",
    },
    {
      title: "Longest streak",
      value: dayCount(data.streaks.longestDays),
      Icon: Zap,
      detail: "All time",
    },
  ];
  return (
    <dl
      aria-label="Training metrics"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 xl:grid-cols-6"
    >
      {stats.map(({ title, value, detail, Icon }) => (
        <div key={title} className="min-w-0 bg-card px-3 py-4 sm:px-4">
          <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted sm:gap-2">
            <Icon className="size-3.5 shrink-0 text-accent" aria-hidden="true" /> {title}
          </dt>
          <dd className="mt-3 text-lg leading-tight font-semibold tracking-tight break-words tabular-nums sm:text-xl">
            {value}
          </dd>
          <dd className="mt-1 text-xs text-muted">{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

const dayCount = (days: number) => `${amount(days)} ${days === 1 ? "day" : "days"}`;
function changeLabel(change: number | null) {
  return change === null
    ? "No prior baseline"
    : `${change > 0 ? "+" : ""}${amount(change)}% vs prior`;
}
const chartDate = (day: string) => dateLabel(day, "short");
const span = (from: string, to: string) => `${dateLabel(from)} – ${dateLabel(shiftDay(to, -1))}`;

export const TrainingTrends = memo(function TrainingTrends({
  data,
  units,
  bucket,
}: {
  data: AnalyticsOverview;
  units: Units;
  bucket: "week" | "month";
}) {
  const labels = data.series.map(({ from }) => chartDate(from));
  const unit = volumeUnit(units);
  const volume = data.series.map(({ volumeGramReps }) => displayWeight(volumeGramReps, units));
  const mean = data.series.map(({ rollingAverageVolumeGramReps }) =>
    displayWeight(rollingAverageVolumeGramReps, units),
  );
  const noVolume = volume.every((value) => value === 0) && mean.every((value) => value === 0);
  const cadence = bucket === "week" ? "Weekly" : "Monthly";
  return (
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <ChartPanel
        title="Training volume"
        description={`${cadence} completed weighted volume and seven-day rolling mean.`}
        plot={
          noVolume
            ? undefined
            : {
                type: "line",
                labels,
                unit,
                series: [
                  { label: "Volume", data: volume, color: 0, fill: true },
                  { label: "7-day mean", data: mean, color: 1, dashed: true },
                ],
              }
        }
        empty="No weighted volume in this period."
        table={
          <DataTable
            title="Training volume"
            headers={["Period", `Volume (${unit})`, `7-day mean (${unit})`]}
            rows={data.series.map((item) => ({
              id: item.from,
              cells: [
                span(item.from, item.to),
                amount(displayWeight(item.volumeGramReps, units)),
                amount(displayWeight(item.rollingAverageVolumeGramReps, units)),
              ],
            }))}
          />
        }
      />
      <ChartPanel
        title="Workout frequency"
        description={`${cadence} completed sessions.`}
        plot={
          data.totals.workouts
            ? {
                type: "bar",
                labels,
                unit: "workouts",
                counts: true,
                series: [
                  {
                    label: "Workouts",
                    data: data.series.map(({ workouts }) => workouts),
                    color: 1,
                  },
                ],
              }
            : undefined
        }
        empty="No workout sessions in this period."
        table={
          <DataTable
            title="Workout frequency"
            headers={["Period", "Workouts", "Training time"]}
            rows={data.series.map((item) => ({
              id: item.from,
              cells: [
                span(item.from, item.to),
                amount(item.workouts),
                durationLabel(item.durationSeconds),
              ],
            }))}
          />
        }
      />
    </div>
  );
});

const metricNames = {
  workouts: "Workouts",
  volumeGramReps: "Training volume",
  durationSeconds: "Training time",
  recordEvents: "Records set",
} as const;
type ComparisonMetric = keyof typeof metricNames;
const metrics: ComparisonMetric[] = [
  "workouts",
  "volumeGramReps",
  "durationSeconds",
  "recordEvents",
];

export function Comparison({ data, units }: { data: AnalyticsOverview; units: Units }) {
  const [metric, setMetric] = useState<ComparisonMetric>("workouts");
  const { previousPeriod } = data;
  const values = previousPeriod[metric];
  function display(value: number, measure: ComparisonMetric) {
    if (measure === "volumeGramReps") return displayWeight(value, units);
    return measure === "durationSeconds" ? value / 60 : value;
  }
  function unitFor(measure: ComparisonMetric) {
    if (measure === "volumeGramReps") return volumeUnit(units);
    if (measure === "durationSeconds") return "min";
    return "";
  }
  function label(value: number, measure: ComparisonMetric) {
    const unit = unitFor(measure);
    return unit ? `${amount(display(value, measure))} ${unit}` : amount(value);
  }
  const unit = unitFor(metric);
  return (
    <ChartPanel
      title="Period comparison"
      description={`Previous period ${span(previousPeriod.range.from, previousPeriod.range.to)}.`}
      action={
        <Label className="w-40">
          Compare{" "}
          <NativeSelect
            className="mt-1"
            value={metric}
            onChange={(event) =>
              setMetric(metrics.find((item) => item === event.currentTarget.value) ?? "workouts")
            }
          >
            {metrics.map((item) => (
              <option key={item} value={item}>
                {metricNames[item]}
              </option>
            ))}
          </NativeSelect>
        </Label>
      }
      plot={
        values.current || values.prior
          ? {
              type: "bar",
              labels: [metricNames[metric]],
              unit,
              counts: !unit,
              series: [
                { label: "Selected period", data: [display(values.current, metric)], color: 0 },
                { label: "Previous period", data: [display(values.prior, metric)], color: 2 },
              ],
            }
          : undefined
      }
      empty="Both periods have zero activity for this measure."
      table={
        <DataTable
          title="Period comparison"
          headers={["Metric", "Selected", "Previous", "Change"]}
          rows={metrics.map((item) => {
            const comparison = previousPeriod[item];
            return {
              id: item,
              cells: [
                metricNames[item],
                label(comparison.current, item),
                label(comparison.prior, item),
                <>
                  {comparison.change > 0 ? "+" : ""}
                  {label(comparison.change, item)}
                  <br />
                  <span className="text-muted">{changeLabel(comparison.percentChange)}</span>
                </>,
              ],
            };
          })}
        />
      }
    />
  );
}

export function RecentWorkouts({ data, history }: { data: AnalyticsOverview; history: string }) {
  const date = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: data.range.timezone,
  });
  return (
    <Card aria-label="Recent workouts">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <CardTitle>Recent workouts</CardTitle>
        <Link to={history} className="rounded text-sm font-semibold text-accent hover:underline">
          Workout history
        </Link>
      </div>
      {data.recentWorkouts.length ? (
        <ul className="mt-2 divide-y divide-border">
          {data.recentWorkouts.map((workout) => (
            <li key={workout.id}>
              <Link
                className="flex items-center justify-between gap-3 rounded py-3 hover:text-accent"
                to={`/app/workouts/${workout.id}`}
              >
                <span className="min-w-0">
                  <span className="block font-semibold wrap-anywhere">{workout.title}</span>
                  <span className="block text-xs text-muted">
                    {workout.completedAt ? date.format(new Date(workout.completedAt)) : ""} ·{" "}
                    {durationLabel(workout.durationSeconds ?? 0)}
                  </span>
                </span>
                <ArrowUpRight className="size-4 shrink-0 text-accent" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-4 rounded-md border border-dashed border-border bg-surface p-4 text-sm">
          <p className="font-semibold">No completed workouts</p>
          <p className="mt-1 text-muted">Finish a workout or choose a period with past sessions.</p>
        </div>
      )}
    </Card>
  );
}
