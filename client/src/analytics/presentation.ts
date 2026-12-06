import type { RecordEvent } from "@repmetrics/shared/analytics";
import { loadGramsTo } from "@repmetrics/shared/workouts";

export type Units = "metric" | "imperial";
const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const precise = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 });
export const amount = (value: number) => number.format(value);
export const loadUnit = (units: Units) => (units === "metric" ? "kg" : "lb");
export const volumeUnit = (units: Units) => `${loadUnit(units)}·reps`;
export const displayWeight = (grams: number, units: Units) => loadGramsTo(grams, units);
export const weightLabel = (grams: number, units: Units) =>
  `${precise.format(displayWeight(grams, units))} ${loadUnit(units)}`;
export const volumeLabel = (grams: number, units: Units) =>
  `${amount(displayWeight(grams, units))} ${volumeUnit(units)}`;

export function durationLabel(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return (
    [
      hours ? `${amount(hours)}h` : "",
      minutes ? `${minutes}m` : "",
      remainder ? `${remainder}s` : "",
    ]
      .filter(Boolean)
      .join(" ") || "0m"
  );
}

export const recordLabels: Record<RecordEvent["kind"], string> = {
  maxLoad: "Heaviest load",
  estimatedOneRepMax: "Estimated 1RM",
  maxRepsAtLoad: "Most reps at load",
  bestSetVolume: "Best set volume",
  bestWorkoutVolume: "Best workout volume",
};

export function recordValue(record: RecordEvent, units: Units) {
  if (record.kind === "maxRepsAtLoad") {
    return `${amount(record.value)} reps at ${weightLabel(record.weightBucketGrams ?? 0, units)}`;
  }
  return record.kind === "maxLoad" || record.kind === "estimatedOneRepMax"
    ? weightLabel(record.value, units)
    : volumeLabel(record.value, units);
}
