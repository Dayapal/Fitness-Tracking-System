import { Temporal } from "@js-temporal/polyfill";
import type { AnalyticsRangeQuery } from "@repmetrics/shared/analytics";
import { ApiError } from "../http-error.ts";

type PlainDate = Temporal.PlainDate;

export const utcBoundary = (date: PlainDate, timezone: string) =>
  new Date(date.toZonedDateTime(timezone).epochMilliseconds);

export function resolveRange(query: AnalyticsRangeQuery, accountTimezone: string, now: Date) {
  const timezone = new Intl.DateTimeFormat("en", {
    timeZone: query.timezone ?? accountTimezone,
  }).resolvedOptions().timeZone;
  const today = Temporal.Instant.fromEpochMilliseconds(now.getTime())
    .toZonedDateTimeISO(timezone)
    .toPlainDate();
  const end = query.to ? Temporal.PlainDate.from(query.to) : today.add({ days: 1 });
  const from = query.from ? Temporal.PlainDate.from(query.from) : end.subtract({ days: 30 });
  const to = query.from && !query.to ? from.add({ days: 30 }) : end;
  const length = from.until(to).days;
  if (length < 1 || length > 366 || from.year < 1 || to.year > 9999) {
    throw new ApiError(
      422,
      "INVALID_DATE_RANGE",
      "Choose an end date after the start, up to 366 days later.",
    );
  }
  return { from, to, today, timezone, length, range: rangeDto(from, to, timezone) };
}

export function rangeDto(from: PlainDate, to: PlainDate, timezone: string) {
  return { from: from.toString(), to: to.toString(), timezone };
}

export function* calendarDays(from: PlainDate, to: PlainDate) {
  for (let date = from; Temporal.PlainDate.compare(date, to) < 0; date = date.add({ days: 1 }))
    yield date;
}

export function* calendarBuckets(from: PlainDate, to: PlainDate, bucket: "week" | "month") {
  for (let start = from; Temporal.PlainDate.compare(start, to) < 0;) {
    const boundary =
      bucket === "week"
        ? start.add({ days: 8 - start.dayOfWeek })
        : start.with({ day: 1 }).add({ months: 1 });
    const end = Temporal.PlainDate.compare(boundary, to) > 0 ? to : boundary;
    yield { start, end };
    start = end;
  }
}

export function streaks(dates: string[], today: PlainDate) {
  let longestDays = 0;
  let run = 0;
  let last: PlainDate | undefined;
  for (const value of dates) {
    const date = Temporal.PlainDate.from(value);
    run = last?.until(date).days === 1 ? run + 1 : 1;
    longestDays = Math.max(longestDays, run);
    last = date;
  }
  const currentDays = last && last.until(today).days <= 1 ? run : 0;
  return { currentDays, longestDays };
}
