import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { authResponseSchema, exerciseListResponseSchema } from "@repmetrics/shared";
import { workoutResponseSchema } from "@repmetrics/shared/workouts";

function previousDay(days: number) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

async function logWorkout(
  page: Page,
  token: string,
  exerciseId: string,
  title: string,
  date: string,
  loadGrams: number,
  reps: number,
) {
  const endpoint = "/api/v1/workouts";
  const headers = { Authorization: `Bearer ${token}` };
  const draftResponse = await page.request.post(endpoint, {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: { title },
  });
  expect(draftResponse.status()).toBe(201);
  const draft = workoutResponseSchema.parse(await draftResponse.json()).data;
  const path = `${endpoint}/${draft.id}`;
  const savedResponse = await page.request.patch(path, {
    headers,
    data: {
      revision: draft.revision,
      exercises: [
        {
          entryId: randomUUID(),
          exerciseId,
          sets: [{ setId: randomUUID(), loadGrams, reps, completed: true }],
        },
      ],
    },
  });
  expect(savedResponse.status()).toBe(200);
  const saved = workoutResponseSchema.parse(await savedResponse.json()).data;
  const finishResponse = await page.request.post(`${path}/complete`, {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: { revision: saved.revision },
  });
  expect(finishResponse.status()).toBe(200);
  const finished = workoutResponseSchema.parse(await finishResponse.json()).data;
  const historical = await page.request.patch(path, {
    headers,
    data: {
      revision: finished.revision,
      startedAt: `${date}T15:00:00Z`,
      completedAt: `${date}T15:30:00Z`,
    },
  });
  expect(historical.status()).toBe(200);
}

test("visualizes real workouts with range, unit, calendar, record, and retry controls", async ({
  page,
}) => {
  test.setTimeout(120_000);
  test.skip(
    !process.env.REPMETRICS_TEST_MONGODB_URI,
    "Start the local replica set for analytics tests.",
  );
  await page.setViewportSize({ width: 1440, height: 950 });
  await page.goto("/register");
  await page.getByRole("textbox", { name: "Display name" }).fill("Analytics Athlete");
  await page.getByRole("textbox", { name: "Email" }).fill(`${randomUUID()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill(randomBytes(24).toString("base64url"));
  const registered = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith("/auth/register") && response.status() === 201,
  );
  await page.getByRole("button", { name: "Create account" }).click();
  const { accessToken } = authResponseSchema.parse(await (await registered).json()).data;
  await page.getByRole("radio", { name: "Kilograms (kg)" }).check();
  await page.getByLabel("Time zone", { exact: true }).selectOption("UTC");
  await page.getByLabel("Appearance", { exact: true }).selectOption("dark");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("heading", { name: "Training overview" })).toBeVisible();
  await expect(page.getByText("No completed workouts", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Training volume" })).toHaveCount(0);

  const catalog = await page.request.get("/api/v1/exercises?q=Bench%20Press", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const catalogExercises = exerciseListResponseSchema.parse(await catalog.json()).data;
  const press = catalogExercises.find(({ name }) => name === "Barbell Bench Press");
  const dumbbell = catalogExercises.find(({ name }) => name === "Dumbbell Bench Press");
  if (!press || !dumbbell)
    throw new Error("The development catalog is missing the bench press fixtures.");
  const priorDay = previousDay(10);
  const latestDay = previousDay(1);
  await logWorkout(
    page,
    accessToken,
    dumbbell.id,
    "Fixture · Opening session",
    priorDay,
    50_000,
    10,
  );
  await logWorkout(page, accessToken, press.id, "Fixture · Strength session", latestDay, 60_000, 5);
  await page.reload();

  const metrics = page.getByLabel("Training metrics", { exact: true });
  await expect(metrics.getByText("800 kg·reps", { exact: true })).toBeVisible();
  await expect(metrics.getByText("1h", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Training volume" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Workout frequency" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Muscle distribution" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Strength progression" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Period comparison" })).toBeVisible();
  const volume = page.getByRole("region", { name: "Training volume", exact: true });
  await volume.getByText("View chart data").click();
  await expect(volume.getByRole("table", { name: "Training volume" })).toBeVisible();
  const recent = page.getByRole("region", { name: "Recent workouts" });
  await expect(recent.getByRole("link", { name: /Fixture · Strength session/ })).toBeVisible();

  await page.getByRole("button", { name: "7 days", exact: true }).click();
  await expect(page).toHaveURL(/days=7/);
  await expect(metrics.getByText("300 kg·reps", { exact: true })).toBeVisible();
  await expect(recent.getByRole("link", { name: /Opening session/ })).toHaveCount(0);
  const grouping = page.getByRole("combobox", { name: "Group by" });
  await grouping.focus();
  await grouping.selectOption("month");
  await expect(page).toHaveURL(/bucket=month/);
  await expect(page.getByText("Monthly completed sessions.")).toBeVisible();
  await expect(grouping).toBeFocused();
  await page.getByText("Custom dates").click();
  await page.getByLabel("From date").fill(priorDay);
  await page.getByLabel("Through date").fill(priorDay);
  await page.getByRole("button", { name: "Apply dates" }).click();
  await expect(metrics.getByText("500 kg·reps", { exact: true })).toBeVisible();
  await expect(recent.getByRole("link", { name: /Opening session/ })).toBeVisible();
  await page.goBack();
  await expect(metrics.getByText("300 kg·reps", { exact: true })).toBeVisible();

  const activity = page.getByRole("region", { name: "Workout activity", exact: true });
  const activeDay = activity.getByRole("radio", { name: /1 workout$/ });
  await expect(activeDay).toBeChecked();
  await activeDay.focus();
  await page.keyboard.press("ArrowRight");
  await expect(activity.getByRole("radio", { checked: true })).toHaveAccessibleName(/0 workouts$/);
  await page.keyboard.press("ArrowLeft");
  await activity.getByRole("link", { name: "View day’s workouts" }).click();
  await expect(page).toHaveURL(new RegExp(`/app/workouts\\?from=${latestDay}`));
  await expect(page.getByRole("link", { name: /Fixture · Strength session/ })).toBeVisible();

  const nav = page.getByRole("navigation", { name: "Workspace", exact: true });
  await nav.getByRole("link", { name: "Analytics", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Analytics sections" })
    .getByRole("link", { name: "Muscles" })
    .click();
  await page.getByRole("combobox", { name: "Muscle group" }).selectOption("chest");
  await expect(page.getByRole("img", { name: "Weekly muscle volume" })).toBeVisible();
  await expect(page).toHaveURL(/muscle=chest/);
  await page
    .getByRole("navigation", { name: "Analytics sections" })
    .getByRole("link", { name: "Strength" })
    .click();
  await expect(page.getByRole("combobox", { name: "Exercise" })).toHaveValue(press.id);
  await page
    .getByRole("region", { name: "Strength progression", exact: true })
    .getByText("View chart data")
    .click();
  await expect(page.getByRole("link", { name: "60 kg, open heaviest set workout" })).toBeVisible();
  const strengthExercise = page.getByRole("combobox", { name: "Exercise" });
  await strengthExercise.focus();
  await strengthExercise.selectOption(dumbbell.id);
  await expect(page).toHaveURL(new RegExp(`exercise=${dumbbell.id}`));
  await expect(page.getByRole("img", { name: "Strength progression" })).toBeVisible();
  await expect(strengthExercise).toBeFocused();
  await page
    .getByRole("region", { name: "Strength progression", exact: true })
    .getByText("View chart data")
    .click();
  await expect(page.getByRole("link", { name: "50 kg, open heaviest set workout" })).toBeVisible();
  await nav.getByRole("link", { name: "Records", exact: true }).click();
  await page.getByRole("button", { name: "All-time best" }).click();
  await page.getByRole("combobox", { name: "Record type" }).selectOption("maxLoad");
  await expect(
    page.getByRole("region", { name: "All-time bests" }).getByText("60 kg", { exact: true }),
  ).toBeVisible();

  await nav.getByRole("link", { name: "Preferences", exact: true }).click();
  await page.getByRole("radio", { name: "Pounds (lb)" }).check();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByRole("status")).toHaveText("Preferences saved");
  await nav.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(metrics.getByText("1,763.7 lb·reps", { exact: true })).toBeVisible();

  let release: () => void = () => {};
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  const overview = "**/api/v1/analytics/overview?*";
  await page.route(overview, async (route) => {
    await wait;
    await route.abort();
  });
  await page.getByRole("button", { name: "90 days", exact: true }).click();
  try {
    await expect(page.getByText("Loading training overview…", { exact: true })).toBeVisible();
  } finally {
    release();
  }
  await expect(page.getByRole("alert")).toContainText("Could not load training overview");
  await page.unroute(overview);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(metrics.getByText("1,763.7 lb·reps", { exact: true })).toBeVisible();

  await page.setViewportSize({ width: 320, height: 800 });
  await expect(page.getByRole("img", { name: "Training volume" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Workout calendar" })).toBeVisible();
  await page.getByRole("button", { name: "365 days", exact: true }).click();
  await expect(page.getByRole("radio", { name: /1 workout$/ })).toHaveCount(2);
  await expect
    .poll(() =>
      page
        .getByRole("region", { name: "Scrollable activity grid" })
        .evaluate((element) => element.scrollLeft),
    )
    .toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.setViewportSize({ width: 1440, height: 950 });
  await nav.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(metrics.getByText("1,763.7 lb·reps", { exact: true })).toBeVisible();
  await recent.getByRole("link", { name: /Fixture · Strength session/ }).click();
  await page.getByRole("link", { name: "Edit workout" }).click();
  await page.getByLabel("Reps", { exact: true }).fill("6");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Fixture · Strength session" })).toBeVisible();
  await nav.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(metrics.getByText("1,895.98 lb·reps", { exact: true })).toBeVisible();
});
