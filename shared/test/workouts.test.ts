import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import {
  loadGramsFrom,
  loadGramsTo,
  workoutPatchSchema,
  workoutSetIssue,
  workoutSetSchema,
} from "../src/workouts.ts";

const uuid = randomUUID();
const fixtureExerciseId = "1".repeat(24);

it("rounds lifting inputs to canonical grams and displays the equivalent weight", () => {
  expect(loadGramsFrom(62.345, "metric")).toBe(62_345);
  expect(loadGramsFrom(135, "imperial")).toBe(61_235);
  expect(loadGramsFrom(0, "imperial")).toBe(0);
  expect(loadGramsTo(61_235, "imperial")).toBeCloseTo(135, 2);
  expect(loadGramsTo(1_000_000, "metric")).toBe(1_000);
});

it("requires measurement-specific evidence only for completed sets", () => {
  const draft = { setId: uuid, completed: false };
  const done = { ...draft, completed: true };
  expect(workoutSetIssue(draft, "weighted")).toBeUndefined();
  expect(workoutSetIssue({ ...done, reps: 6 }, "weighted")).toMatch(/load/);
  expect(workoutSetIssue({ ...done, reps: 6, loadGrams: 60_000 }, "weighted")).toBeUndefined();
  expect(workoutSetIssue({ ...done, reps: 6, assistanceGrams: 0 }, "assisted")).toBeUndefined();
  expect(workoutSetIssue({ ...done, loadGrams: 500, reps: 6 }, "bodyweight")).toMatch(
    /measurement/,
  );
  expect(workoutSetIssue({ ...done, seconds: 30 }, "timed")).toBeUndefined();
  expect(workoutSetIssue(done, "timed")).toMatch(/duration/);
  expect(workoutSetSchema.safeParse({ ...done, reps: 3.5 }).success).toBe(false);
  expect(workoutSetSchema.safeParse({ ...done, rpe: 11 }).success).toBe(false);
});

it("rejects duplicate set IDs across entries and extra private workout fields", () => {
  const entries = Array.from({ length: 2 }, () => ({
    entryId: randomUUID(),
    exerciseId: fixtureExerciseId,
    sets: [{ setId: uuid, completed: false }],
  }));
  expect(workoutPatchSchema.safeParse({ revision: 0, exercises: entries }).success).toBe(false);
  expect(
    workoutPatchSchema.safeParse({
      revision: 0,
      ownerId: fixtureExerciseId,
      title: "Fixture workout",
    }).success,
  ).toBe(false);
  expect(
    workoutPatchSchema.safeParse({ revision: 0, exercises: entries.slice(0, 1) }).success,
  ).toBe(true);
});

it("accepts optional unilateral side and workoutType without breaking legacy sets", () => {
  expect(
    workoutSetSchema.safeParse({ setId: uuid, completed: true, reps: 10, side: "left" }).success,
  ).toBe(true);
  expect(
    workoutSetSchema.safeParse({ setId: uuid, completed: true, reps: 10, side: "invalid" }).success,
  ).toBe(false);
  expect(
    workoutPatchSchema.safeParse({ revision: 1, workoutType: "yoga", title: "Morning Yoga" })
      .success,
  ).toBe(true);
  expect(workoutPatchSchema.safeParse({ revision: 1, workoutType: "cardio" }).success).toBe(false);
});
