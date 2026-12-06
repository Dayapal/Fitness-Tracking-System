import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("browses the seeded library and creates, edits, and archives a private exercise", async ({
  page,
}) => {
  test.skip(
    !process.env.REPMETRICS_TEST_MONGODB_URI,
    "Start the local replica set for exercise tests.",
  );
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/register");
  await page.getByLabel("Display name").fill("Catalog Athlete");
  await page.getByLabel("Email", { exact: true }).fill(`${randomUUID()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill(randomBytes(24).toString("base64url"));
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Exercises" }).click();
  await expect(page.getByRole("heading", { name: "Exercise library" })).toBeVisible();
  await expect(page.getByText("Showing 25 exercises")).toBeVisible();
  await page.getByRole("button", { name: "Load more exercises" }).click();
  await expect(page.getByText("Showing 50 exercises")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  await page.getByRole("searchbox", { name: "Search exercises" }).fill("bench press");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByLabel("Equipment", { exact: true }).selectOption("barbell");
  await expect(page.getByText("Showing 1 exercise", { exact: true })).toBeVisible();
  expect(new URL(page.url()).searchParams.get("q")).toBe("bench press");
  await page.goBack();
  await expect(page.getByText("Showing 2 exercises", { exact: true })).toBeVisible();
  await page.goForward();
  await expect(page.getByText("Showing 1 exercise", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Barbell Bench Press" }).click();
  await expect(page.getByRole("heading", { name: "Barbell Bench Press" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "How to perform this exercise" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit", exact: true })).toHaveCount(0);

  await page.getByRole("link", { name: "Back to exercises" }).click();
  await page.getByRole("link", { name: "New exercise" }).click();
  const name = "Pause Push-up Test";
  await page.getByLabel("Exercise name").fill(name);
  await page.getByRole("checkbox", { name: "Core" }).check();
  await page
    .getByLabel("Instructions", { exact: true })
    .fill("Start in a high plank.\nPause briefly before pressing back up.");
  await page.getByRole("button", { name: "Save exercise" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByText("Custom exercise", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Edit", exact: true }).click();
  await page.getByLabel("Difficulty").selectOption("intermediate");
  await page.getByRole("button", { name: "Save exercise" }).click();
  await expect(page.getByRole("cell", { name: "Intermediate" })).toBeVisible();
  const detail = page.url();

  const archive = page.getByRole("button", { name: "Archive", exact: true });
  await archive.click();
  await expect(page.getByRole("dialog", { name: "Archive exercise?" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(archive).toBeFocused();
  await archive.click();
  await page.getByRole("button", { name: "Archive exercise", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Exercise library" })).toBeVisible();
  await page.getByLabel("Source", { exact: true }).selectOption("custom");
  await expect(page.getByText("No matching exercises")).toBeVisible();
  await page.goto(detail);
  await expect(page.getByRole("alert")).toContainText("This exercise could not be found.");
});
