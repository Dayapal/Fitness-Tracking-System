import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("logs and recovers a draft, then edits, duplicates, and deletes completed history", async ({
  page,
}) => {
  test.setTimeout(90_000);
  test.skip(
    !process.env.REPMETRICS_TEST_MONGODB_URI,
    "Start the local replica set for workout tests.",
  );
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/register");
  await page.getByRole("textbox", { name: "Display name" }).fill("Workout Athlete");
  await page.getByRole("textbox", { name: "Email" }).fill(`${randomUUID()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill(randomBytes(24).toString("base64url"));
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/app\/onboarding$/);
  await page.getByRole("radio", { name: "Kilograms (kg)" }).check();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(/\/app\/dashboard$/);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Workouts" }).click();
  await expect(page.getByRole("heading", { name: "Workouts", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Start workout" }).click();
  await page.getByRole("button", { name: "Start workout" }).click();
  await expect(page).toHaveURL(/\/app\/workouts\/active$/);
  await page.getByLabel("Workout title").fill("Morning Strength");

  await page.getByRole("button", { name: "Add exercise" }).click();
  const picker = page.getByRole("dialog", { name: "Add exercise" });
  await picker.getByLabel("Search exercises").fill("Barbell Bench Press");
  await picker.getByRole("button", { name: "Search", exact: true }).click();
  await picker.getByRole("button", { name: /Barbell Bench Press/ }).click();
  const first = page.getByRole("group", { name: "Set 1" });
  await first.getByLabel("Reps").fill("5");
  await first.getByLabel("Load (kg)").fill("62.5");
  await first.getByLabel(/Rest.*s/).fill("1");
  await first.getByLabel("RPE").fill("8.5");
  await first.getByRole("checkbox", { name: "Complete set 1" }).check();
  await expect(page.getByText("Rest complete", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Add set" }).click();
  const second = page.getByRole("group", { name: "Set 2" });
  await second.getByLabel("Reps").fill("8");
  await second.getByRole("button", { name: "Remove set 2" }).click();
  await expect(second).toHaveCount(0);
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  const patch = "**/api/v1/workouts/*";
  await page.route(patch, (route) =>
    route.request().method() === "PATCH" ? route.abort() : route.continue(),
  );
  await page.getByLabel("Workout notes").fill("Paused reps and steady tempo.");
  await expect(page.getByRole("alert")).toContainText("Try again");
  await page.getByLabel("Timer seconds").fill("120");
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.reload();
  await expect(page.getByLabel("Workout notes")).toHaveValue("Paused reps and steady tempo.");
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("Try again");
  await page.unroute(patch);
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Finish workout" }).click();
  await expect(page.getByRole("heading", { name: "Morning Strength" })).toBeVisible();
  await expect(page.getByText("Paused reps and steady tempo.")).toBeVisible();
  await expect(page.getByText(/5 reps.*62\.5 kg.*RPE 8\.5/)).toBeVisible();
  const original = page.url();

  await page.getByRole("link", { name: "Back to workouts" }).click();
  await page.getByRole("link", { name: /Morning Strength/ }).click();
  await page.getByRole("link", { name: "Edit workout" }).click();
  await page.getByLabel("Workout title").fill("Revised Morning Strength");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Revised Morning Strength" })).toBeVisible();
  await page.getByRole("button", { name: "Duplicate workout" }).click();
  await expect(page.getByLabel("Workout title")).toHaveValue("Revised Morning Strength");
  await expect(page.getByLabel("Workout notes")).toHaveValue("");
  await expect(page.getByRole("checkbox", { name: "Complete set 1" })).not.toBeChecked();
  await page.getByText("Previous performance", { exact: true }).click();
  await expect(page.getByRole("link", { name: "Revised Morning Strength" })).toBeVisible();
  await expect(page.getByText(/5 reps.*62\.5 kg/)).toBeVisible();
  await page.getByRole("button", { name: "Discard draft" }).click();
  await page
    .getByRole("dialog", { name: "Discard draft?" })
    .getByRole("button", { name: "Discard draft" })
    .click();
  await expect(page).toHaveURL(/\/app\/workouts$/);
  await page.goto(original);
  await page.getByRole("button", { name: "Delete workout" }).click();
  const confirmation = page.getByRole("dialog", { name: "Delete workout?" });
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Revised Morning Strength" })).toBeVisible();
  await page.getByRole("button", { name: "Delete workout" }).click();
  await confirmation.getByRole("button", { name: "Delete workout" }).click();
  await expect(page.getByText("No completed workouts", { exact: true })).toBeVisible();
});
