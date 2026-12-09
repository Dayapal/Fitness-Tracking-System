import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("starts an ordered template, tracks goal completion, and opens achievement evidence", async ({
  page,
}) => {
  test.setTimeout(120_000);
  test.skip(
    !process.env.REPMETRICS_TEST_MONGODB_URI,
    "Start the local replica set for planning tests.",
  );
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/register");
  await page.getByRole("textbox", { name: "Display name" }).fill("Planning Athlete");
  await page.getByRole("textbox", { name: "Email" }).fill(`${randomUUID()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill(randomBytes(24).toString("base64url"));
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("radio", { name: "Kilograms (kg)" }).check();
  await page.getByLabel("Time zone", { exact: true }).selectOption("UTC");
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("heading", { name: "Training overview" })).toBeVisible();

  async function navigate(name: string) {
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page
      .getByRole("dialog", { name: "Workspace" })
      .getByRole("link", { name, exact: true })
      .click();
  }

  await navigate("Goals");
  await page.getByRole("link", { name: "New goal" }).click();
  await page.getByLabel("Goal name").fill("Two sessions");
  await page.getByLabel("Target (workouts)").fill("2");
  await page.getByRole("button", { name: "Create goal" }).click();
  await expect(page.getByRole("progressbar", { name: "Two sessions progress" })).toHaveAttribute(
    "value",
    "0",
  );

  await navigate("Templates");
  await page.getByRole("button", { name: "Copy starter Full Body" }).click();
  await page.getByRole("link", { name: "Open template Full Body" }).click();
  await page.getByLabel("Template name").fill("Repeat circuit");
  await page.getByLabel("Folder").fill("Training");
  await page.getByRole("button", { name: "Move Push-up up" }).click();
  const squatDefaults = page
    .getByRole("region", { name: "Goblet Squat" })
    .getByRole("group", { name: "Default set 1" });
  await squatDefaults.getByLabel("Load (kg)").fill("22.5");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByRole("link", { name: "Open template Repeat circuit" })).toBeVisible();
  await page.getByLabel("Folder").fill("training");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/folder=training/);
  await page.getByRole("link", { name: "Open template Repeat circuit" }).click();
  await expect(page.getByLabel("Folder")).toHaveValue("Training");
  const ordered = page
    .locator("section[aria-label]")
    .filter({ has: page.getByRole("group", { name: "Default set 1" }) });
  await expect(ordered.first()).toHaveAttribute("aria-label", "Push-up");
  const templateUrl = page.url();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  async function finishTemplate() {
    await page.getByRole("button", { name: "Start workout", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/workouts\/active$/);
    const set = page
      .getByRole("region", { name: "Goblet Squat" })
      .getByRole("group", { name: "Set 1" });
    await expect(set.getByLabel("Load (kg)")).toHaveValue("22.5");
    await set.getByRole("checkbox", { name: "Complete set 1" }).check();
    await page.getByRole("button", { name: "Finish workout" }).click();
    await expect(page.getByRole("heading", { name: "Repeat circuit" })).toBeVisible();
  }

  await finishTemplate();
  await navigate("Overview");
  const module = page.getByRole("region", { name: "Goal progress" });
  await expect(module.getByRole("progressbar", { name: "Two sessions progress" })).toHaveAttribute(
    "value",
    "50",
  );
  await expect(module.getByText("1 workout / 2 workouts")).toBeVisible();
  await page.goto(templateUrl);
  await finishTemplate();
  await navigate("Goals");
  await expect(page.getByRole("progressbar", { name: "Two sessions progress" })).toHaveAttribute(
    "value",
    "100",
  );
  await page.getByRole("link", { name: "Achievements", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Two sessions" })).toBeVisible();
  await page.getByRole("combobox", { name: "Achievement type" }).selectOption("personalRecord");
  await expect(page.getByRole("heading", { name: "Personal record · Goblet Squat" })).toHaveCount(
    1,
  );
  await page.getByRole("link", { name: "Source workout" }).click();
  await expect(page.getByRole("heading", { name: "Repeat circuit" })).toBeVisible();

  await page.goto(templateUrl);
  await page.getByRole("button", { name: "Delete template" }).click();
  await page
    .getByRole("dialog", { name: "Delete template?" })
    .getByRole("button", { name: "Delete template" })
    .click();
  await expect(page.getByText("No saved templates")).toBeVisible();
});
