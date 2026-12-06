import type { AnalyticsActivity, AnalyticsOverview } from "@repmetrics/shared/analytics";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Card, CardTitle } from "../ui/card.tsx";
import { cn } from "../ui/classes.ts";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import type { DateRange } from "./api.ts";
import { useActivity } from "./api.ts";
import { DataTable } from "./graph.tsx";
import { PanelError, PanelLoading } from "./panels.tsx";
import { amount, durationLabel, volumeLabel } from "./presentation.ts";
import { dateLabel, shiftDay } from "./range.tsx";

const levelColors = [
  "var(--page)",
  "color-mix(in srgb, var(--accent) 36%, var(--page))",
  "color-mix(in srgb, var(--accent) 58%, var(--page))",
  "var(--accent)",
];
const workoutsLabel = (workouts: number) =>
  `${workouts} ${workouts === 1 ? "workout" : "workouts"}`;

export function ActivityPanel({
  range,
  consistency,
  link,
}: {
  range: DateRange;
  consistency?: AnalyticsOverview["consistency"];
  link?: string;
}) {
  const report = useActivity(range);
  if (report.isPending) return <PanelLoading title="activity" />;
  if (report.isError)
    return (
      <PanelError
        title="Could not load activity"
        error={report.error}
        retry={() => void report.refetch()}
      />
    );
  return (
    <ActivityGrid
      key={`${range.from}/${range.to}/${range.timezone}`}
      data={report.data}
      {...(consistency ? { consistency } : {})}
      {...(link ? { link } : {})}
    />
  );
}

function ActivityGrid({
  data,
  consistency,
  link,
}: {
  data: AnalyticsActivity;
  consistency?: AnalyticsOverview["consistency"];
  link?: string;
}) {
  const {
    preferences: { units },
  } = useWorkspaceAccount();
  const { days } = data;
  const group = useId();
  const grid = useRef<HTMLDivElement>(null);
  const selectedCell = useRef<HTMLLabelElement>(null);
  const trainedDays = days.filter(({ workouts }) => workouts > 0);
  const [selected, select] = useState(trainedDays.at(-1)?.date ?? days.at(-1)?.date);
  useLayoutEffect(() => {
    const viewport = grid.current;
    const cell = selectedCell.current;
    if (!viewport || !cell) return;
    const { left, right } = viewport.getBoundingClientRect();
    const mark = cell.getBoundingClientRect();
    if (mark.right > right - 12) viewport.scrollLeft += mark.right - right + 12;
    else if (mark.left < left + 12) viewport.scrollLeft += mark.left - left - 12;
  }, [selected]);
  const detail = days.find(({ date }) => date === selected);
  const first = days[0]?.date;
  const padding = first ? (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  const cells = [...Array<null>(padding).fill(null), ...days];
  const activeDays = trainedDays.length;
  return (
    <Card aria-label="Workout activity" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <CardTitle>Workout activity</CardTitle>
          <p className="mt-1 text-sm text-muted">
            {activeDays
              ? `${activeDays} active ${activeDays === 1 ? "day" : "days"} in this period.`
              : "There were no workout days in this period."}
          </p>
        </div>
        {consistency && (
          <div className="rounded-md bg-selected px-3 py-2 text-sm text-accent">
            <strong className="tabular-nums">
              {consistency.score === null ? "—" : `${amount(consistency.score)}%`}
            </strong>{" "}
            consistency
            <p className="text-xs">
              {consistency.activeDays} of {consistency.eligibleDays} elapsed days
            </p>
          </div>
        )}
        {link && (
          <Link className="rounded text-sm font-semibold text-accent hover:underline" to={link}>
            Open calendar
          </Link>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <p>Choose a day to see its activity.</p>
        <ul aria-label="Workouts per day" className="flex flex-wrap gap-2">
          {["0", "1", "2", "3+"].map((label, index) => (
            <li className="flex items-center gap-1" key={label}>
              <span
                aria-hidden="true"
                className="size-3 rounded-sm border border-control"
                style={{ backgroundColor: levelColors[index] }}
              />{" "}
              {label}
            </li>
          ))}
        </ul>
      </div>
      <div
        role="region"
        aria-label="Scrollable activity grid"
        className="max-w-full overflow-x-auto rounded-md border border-border bg-surface p-3"
        ref={grid}
      >
        <div className="grid w-max grid-cols-[2rem_auto] gap-2">
          <div
            aria-hidden="true"
            className="grid grid-rows-7 gap-1 pt-6 text-[0.65rem] leading-6 text-muted"
          >
            {["Mon", "", "Wed", "", "Fri", "", "Sun"].map((label, index) => (
              <span key={index}>{label}</span>
            ))}
          </div>
          <fieldset className="min-w-0">
            <legend className="sr-only">Workout activity by day</legend>
            <div
              aria-hidden="true"
              className="mb-1 grid h-5 auto-cols-[1.5rem] grid-flow-col gap-1 text-[0.65rem] text-muted"
            >
              {Array.from({ length: Math.ceil(cells.length / 7) }, (_, index) => {
                const week = cells.slice(index * 7, index * 7 + 7);
                const start =
                  week.find((item) => item?.date.endsWith("-01")) ??
                  (index === 0 ? days[0] : undefined);
                return (
                  <span className="relative" key={index}>
                    {start && (
                      <span className="absolute whitespace-nowrap">
                        {new Intl.DateTimeFormat(undefined, {
                          month: "short",
                          timeZone: "UTC",
                        }).format(new Date(`${start.date}T00:00:00Z`))}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
            <div className="grid auto-cols-[1.5rem] grid-flow-col grid-rows-7 gap-1">
              {cells.map((day, index) => {
                if (!day)
                  return <span key={`empty-${index}`} aria-hidden="true" className="size-6" />;
                const name = `${dateLabel(day.date, "full")}, ${workoutsLabel(day.workouts)}`;
                return (
                  <label
                    key={day.date}
                    title={name}
                    ref={selected === day.date ? selectedCell : null}
                    className={cn(
                      "relative block size-6 cursor-pointer rounded-sm border border-control hover:ring-2 hover:ring-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
                      selected === day.date && "ring-2 ring-ink",
                    )}
                    style={{ backgroundColor: levelColors[Math.min(day.workouts, 3)] }}
                  >
                    <input
                      className="sr-only"
                      type="radio"
                      name={group}
                      aria-label={name}
                      checked={selected === day.date}
                      onChange={() => select(day.date)}
                    />
                  </label>
                );
              })}
            </div>
          </fieldset>
        </div>
      </div>
      {detail && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-selected px-3 py-2 text-sm">
          <div aria-live="polite">
            <strong>{dateLabel(detail.date, "full")}</strong>
            <p className="text-xs text-muted">
              {workoutsLabel(detail.workouts)} · {durationLabel(detail.durationSeconds)} ·{" "}
              {volumeLabel(detail.volumeGramReps, units)}
            </p>
          </div>
          {detail.workouts > 0 && (
            <Link
              to={`/app/workouts?from=${detail.date}&to=${shiftDay(detail.date, 1)}`}
              className="rounded py-2 text-sm font-semibold text-accent hover:underline"
            >
              View day’s workouts
            </Link>
          )}
        </div>
      )}
      <details className="border-t border-border pt-2">
        <summary className="w-fit cursor-pointer rounded text-sm font-semibold text-accent leading-9">
          View daily data
        </summary>
        <DataTable
          title="Daily workout activity"
          headers={["Day", "Workouts", "Training time", "Volume"]}
          rows={days.map((day) => ({
            id: day.date,
            cells: [
              dateLabel(day.date),
              day.workouts,
              durationLabel(day.durationSeconds),
              volumeLabel(day.volumeGramReps, units),
            ],
          }))}
        />
      </details>
    </Card>
  );
}
