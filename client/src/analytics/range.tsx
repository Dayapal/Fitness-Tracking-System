import { CalendarDays } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { Button } from "../ui/button.tsx";
import { Input, Label, NativeSelect } from "../ui/form.tsx";
import { ErrorNotice } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import type { DateRange } from "./api.ts";

const presets = [7, 30, 90, 365] as const;
const presetLabel = (days: number) => `${days} days`;

const utcDate = (value: string) => new Date(`${value}T00:00:00Z`);
const validDate = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  value >= "0001-01-01" &&
  Number.isFinite(utcDate(value).getTime()) &&
  utcDate(value).toISOString().slice(0, 10) === value;

export function shiftDay(value: string, days: number) {
  const next = utcDate(value);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export function localDay(timezone: string) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (name: string) => parts.find(({ type }) => type === name)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

type DateLabelStyle = "full" | "medium" | "short" | "month";
const dateLabels = new Map<DateLabelStyle, Intl.DateTimeFormat>();

export function dateLabel(value: string, style: DateLabelStyle = "medium") {
  let formatter = dateLabels.get(style);
  if (!formatter) {
    const fields: Intl.DateTimeFormatOptions =
      style === "short"
        ? { month: "short", day: "numeric" }
        : style === "month"
          ? { month: "short" }
          : { dateStyle: style };
    formatter = new Intl.DateTimeFormat(undefined, { timeZone: "UTC", ...fields });
    dateLabels.set(style, formatter);
  }
  return formatter.format(utcDate(value));
}

function validRange(from: string, to: string) {
  return (
    validDate(from) &&
    validDate(to) &&
    from < to &&
    utcDate(to).getTime() - utcDate(from).getTime() <= 366 * 86_400_000
  );
}

export function useAnalyticsRange() {
  const { preferences } = useWorkspaceAccount();
  const [search, setSearch] = useSearchParams();
  const latest = useRef(search);
  useLayoutEffect(() => {
    latest.current = search;
  }, [search]);
  const timezone = preferences.timezone;
  const today = localDay(timezone);
  const from = search.get("from") ?? "";
  const to = search.get("to") ?? "";
  const explicit = validRange(from, to);
  const preset = presets.find((value) => String(value) === search.get("days")) ?? 30;
  const bucket: "week" | "month" = search.get("bucket") === "month" ? "month" : "week";
  const range: DateRange = explicit
    ? { from, to, timezone }
    : { from: shiftDay(today, 1 - preset), to: shiftDay(today, 1), timezone };

  function update(changes: Record<string, string | null>) {
    const next = new URLSearchParams(latest.current);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    latest.current = next;
    setSearch(next);
  }

  function link(path: string, extra: Record<string, string> = {}) {
    const params = new URLSearchParams(explicit ? { from, to } : { days: String(preset) });
    for (const [key, value] of Object.entries(extra)) params.set(key, value);
    return `${path}?${params}`;
  }
  return { range, search, update, link, bucket, preset: explicit ? null : preset };
}

export function RangeControls({
  filters,
  grouping,
}: {
  filters: ReturnType<typeof useAnalyticsRange>;
  grouping?: boolean;
}) {
  const [error, setError] = useState<string>();
  const through = shiftDay(filters.range.to, -1);
  return (
    <section
      aria-label="Reporting period"
      className="min-w-0 rounded-xl border border-border bg-surface px-4 py-3 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <CalendarDays className="size-4 shrink-0 text-accent" aria-hidden="true" />
          <p className="font-semibold tabular-nums" aria-live="polite">
            {dateLabel(filters.range.from)} – {dateLabel(through)}
          </p>
          <span className="text-xs text-muted wrap-anywhere">
            {filters.range.timezone.replaceAll("_", " ")}
          </span>
        </div>
        <div
          className="grid w-full grid-cols-4 gap-1 sm:flex sm:w-auto sm:flex-wrap"
          role="group"
          aria-label="Date presets"
        >
          {presets.map((days) => (
            <Button
              key={days}
              variant={filters.preset === days ? "secondary" : "quiet"}
              className="px-1 sm:px-3"
              aria-pressed={filters.preset === days}
              onClick={() => {
                setError(undefined);
                filters.update({ days: String(days), from: null, to: null });
              }}
            >
              {presetLabel(days)}
            </Button>
          ))}
        </div>
        {grouping && (
          <Label className="flex items-center gap-2 text-xs font-medium text-muted">
            Group by
            <NativeSelect
              className="w-24"
              value={filters.bucket}
              onChange={(event) => filters.update({ bucket: event.currentTarget.value })}
            >
              <option value="week">Week</option>
              <option value="month">Month</option>
            </NativeSelect>
          </Label>
        )}
      </div>
      <details className="mt-1">
        <summary className="w-fit cursor-pointer rounded text-sm font-medium text-accent leading-9">
          Custom dates
        </summary>
        <form
          key={`${filters.range.from}/${filters.range.to}`}
          className="grid items-end gap-3 pt-2 sm:grid-cols-[minmax(0,11rem)_minmax(0,11rem)_auto] sm:justify-start"
          onSubmit={(event) => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            const start = String(fields.get("start"));
            const end = String(fields.get("end"));
            if (!validDate(end) || !validRange(start, shiftDay(end, 1))) {
              setError("Choose up to 366 days with the end date on or after the start.");
              return;
            }
            setError(undefined);
            filters.update({ days: null, from: start, to: shiftDay(end, 1) });
          }}
        >
          <Label>
            From date{" "}
            <Input
              type="date"
              name="start"
              className="mt-1 min-w-0"
              defaultValue={filters.range.from}
              required
            />
          </Label>
          <Label>
            Through date{" "}
            <Input
              type="date"
              name="end"
              className="mt-1 min-w-0"
              defaultValue={through}
              required
            />
          </Label>
          <Button variant="secondary" type="submit">
            Apply dates
          </Button>
          {error && (
            <div className="sm:col-span-3">
              <ErrorNotice>{error}</ErrorNotice>
            </div>
          )}
        </form>
      </details>
    </section>
  );
}
