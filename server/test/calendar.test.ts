import { Temporal } from "@js-temporal/polyfill";
import { expect, it } from "vitest";
import { resolveRange, utcBoundary } from "../src/analytics/calendar.ts";

it("uses actual UTC instants for spring-forward, fall-back, and half-hour time zones", () => {
  const utc = (day: string, zone: string) => utcBoundary(Temporal.PlainDate.from(day), zone);
  const durationHours = (start: string, end: string, zone: string) =>
    (utc(end, zone).getTime() - utc(start, zone).getTime()) / 3_600_000;
  expect(durationHours("2025-03-09", "2025-03-10", "America/New_York")).toBe(23);
  expect(durationHours("2025-11-02", "2025-11-03", "America/New_York")).toBe(25);
  expect(utc("2025-09-08", "Asia/Kolkata").toISOString()).toBe("2025-09-07T18:30:00.000Z");
});

it("derives the default range from the account's local day at a UTC date boundary", () => {
  const now = new Date("2025-01-01T01:00:00.000Z");
  const west = resolveRange({}, "America/Los_Angeles", now);
  const east = resolveRange({}, "Asia/Kolkata", now);
  expect(west.today.toString()).toBe("2024-12-31");
  expect(west.range).toMatchObject({ from: "2024-12-02", to: "2025-01-01" });
  expect(east.today.toString()).toBe("2025-01-01");
  expect(east.range).toMatchObject({ from: "2024-12-03", to: "2025-01-02" });
});
