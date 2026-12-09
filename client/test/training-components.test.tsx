// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import type { Goal } from "@repmetrics/shared/planning";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it } from "vitest";
import { ChartPanel, DataTable } from "../src/analytics/graph.tsx";
import { GoalProgress } from "../src/planning/goal-progress.tsx";
import { emptySet, setPayload } from "../src/workouts/draft.ts";

afterEach(cleanup);

it("exposes chart data as a titled table only while its disclosure is open", async () => {
  render(
    <ChartPanel
      title="Fixture trend"
      description="Fixture description"
      empty="No chart points."
      table={
        <DataTable
          title="Fixture values"
          headers={["Day", "Reps"]}
          rows={[{ id: "1", cells: ["Monday", 6] }]}
        />
      }
    />,
  );
  expect(screen.getByRole("region", { name: "Fixture trend" })).toBeInTheDocument();
  expect(screen.getByText("No chart points.")).toBeVisible();
  expect(screen.queryByRole("table", { name: "Fixture values" })).toBeNull();
  const summary = screen.getByText("View chart data");
  fireEvent.click(summary);
  expect(await screen.findByRole("table", { name: "Fixture values" })).toBeVisible();
  expect(screen.getByRole("columnheader", { name: "Reps" })).toBeVisible();
  expect(screen.getByRole("rowheader", { name: "Monday" })).toBeVisible();
  fireEvent.click(summary);
  await waitFor(() => expect(screen.queryByRole("table", { name: "Fixture values" })).toBeNull());
});

it("presents goal progress, status, preferred units, and the source goal link", () => {
  const goal: Goal = {
    id: "1".repeat(24),
    type: "exerciseWeight",
    name: "Fixture lift",
    exerciseName: "Bench Press",
    status: "active",
    timezone: "UTC",
    windowStart: "2026-01-01",
    windowEndExclusive: "2026-02-01",
    target: 100_000,
    observedValue: 50_000,
    progressPercent: 50,
  };
  const view = (units: "metric" | "imperial") => (
    <MemoryRouter>
      <GoalProgress goal={goal} units={units} link />
    </MemoryRouter>
  );
  const { rerender } = render(view("metric"));
  const progress = screen.getByRole("progressbar", { name: "Fixture lift progress" });
  expect(progress).toHaveAttribute("value", "50");
  expect(progress).toHaveAttribute("max", "100");
  expect(screen.getByRole("link", { name: "Fixture lift" })).toHaveAttribute(
    "href",
    "/app/goals/" + goal.id,
  );
  expect(screen.getByText("Active")).toBeVisible();
  expect(screen.getByText("50 kg / 100 kg")).toBeVisible();
  rerender(view("imperial"));
  expect(screen.getByText("110.231 lb / 220.462 lb")).toBeVisible();
  expect(progress).toHaveAttribute("value", "50");
});

it("converts edited pound inputs and rejects incomplete or out-of-range sets", () => {
  const base = { ...emptySet(), completed: true, reps: "6" };
  expect(setPayload({ ...base, weight: "135" }, "weighted", "imperial")).toMatchObject({
    data: { setId: base.setId, completed: true, reps: 6, loadGrams: 61_235 },
  });
  expect(setPayload({ ...base, weight: "0" }, "assisted", "metric")).toMatchObject({
    data: { assistanceGrams: 0 },
  });
  expect(setPayload(base, "weighted", "metric")).toMatchObject({
    error: expect.stringMatching(/load/i),
  });
  expect(setPayload({ ...base, rpe: "11" }, "bodyweight", "metric")).toHaveProperty("error");
});
