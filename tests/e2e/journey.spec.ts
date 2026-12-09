import { randomBytes, randomUUID } from "node:crypto";
import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function audit(page: Page, view: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(
    violations.map(({ id, nodes }) => ({
      rule: id,
      targets: nodes.map(({ target }) => target),
    })),
    view,
  ).toEqual([]);
}

test("scans public pages for accessibility", async ({ browserName, page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Make progress visible." })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await audit(page, "320 px landing");
  await page.setViewportSize({ width: 1440, height: 900 });
  await audit(page, "1440 px landing");
  // Firefox 159 can crash when axe and Playwright inspect ARIA labels (Playwright #44135).
  if (browserName !== "firefox") {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
    await audit(page, "registration form");
  }
});

test("registers, signs in, measures a completed workout, creates a goal, and signs out", async ({
  browserName,
  page,
}) => {
  test.setTimeout(150_000);
  test.skip(!process.env.REPMETRICS_TEST_MONGODB_URI, "Start the local test replica set.");
  const email = randomUUID() + "@example.test";
  const password = randomBytes(24).toString("base64url");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });

  async function auditWorkspace(view: string) {
    // Firefox 159 can crash on labeled selectors after an axe scan (Playwright #44135).
    if (browserName !== "firefox") await audit(page, view);
  }

  async function signOut() {
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
  }

  await test.step("Register, finish setup and return through the sign-in form", async () => {
    await page.goto("/register");
    await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
    await page.getByRole("textbox", { name: "Display name" }).fill("Release journey fixture");
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Create account" }).click();
    await page.getByRole("radio", { name: "Kilograms (kg)" }).check();
    await page.getByLabel("Time zone", { exact: true }).selectOption("UTC");
    await page.getByLabel("Appearance", { exact: true }).selectOption("system");
    await page.getByRole("button", { name: "Finish setup" }).click();
    await expect(page.getByRole("heading", { name: "Training overview" })).toBeVisible();
    await expect(page.getByText("No completed workouts", { exact: true })).toBeVisible();
    await signOut();
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Training overview" })).toBeVisible();
  });

  await test.step("Use a small viewport and complete a weighted set", async () => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    const nav = page.getByRole("button", { name: "Open navigation" });
    await nav.focus();
    await nav.press("Enter");
    await expect(page.getByRole("dialog", { name: "Workspace" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(nav).toBeFocused();
    await page.getByRole("link", { name: "Start workout" }).click();
    await page.getByRole("button", { name: "Start workout" }).click();
    await expect(page).toHaveURL(/\/app\/workouts\/active$/);
    await page.getByLabel("Workout title").fill("Release fixture bench session");
    await page.getByRole("button", { name: "Add exercise" }).click();
    const picker = page.getByRole("dialog", { name: "Add exercise" });
    await picker.getByLabel("Search exercises").fill("Barbell Bench Press");
    await picker.getByRole("button", { name: "Search", exact: true }).click();
    await picker.getByRole("button", { name: /Barbell Bench Press/ }).click();
    const set = page
      .getByRole("region", { name: "Barbell Bench Press" })
      .getByRole("group", { name: "Set 1" });
    const finish = page.getByRole("button", { name: "Finish workout" });
    await expect(finish).toBeDisabled();
    await set.getByLabel("Reps").fill("8");
    await set.getByLabel("Load (kg)").fill("62.5");
    await expect(page.getByText("Draft saved", { exact: true })).toBeVisible();
    await set.getByRole("checkbox", { name: "Complete set 1" }).check();
    await expect(finish).toBeEnabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await auditWorkspace("320 px workout editor");
    await finish.click();
    await expect(
      page.getByRole("heading", { name: "Release fixture bench session" }),
    ).toBeVisible();
  });

  await test.step("Trace dashboard volume to analytics and create a weekly goal", async () => {
    const visit = async (name: string) => {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await page
        .getByRole("dialog", { name: "Workspace" })
        .getByRole("link", { name, exact: true })
        .click();
    };
    await visit("Overview");
    const metrics = page.locator('dl[aria-label="Training metrics"]');
    await expect(metrics.getByText("500 kg·reps", { exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: "Training volume" })).toBeVisible();
    await auditWorkspace("320 px dashboard after training");
    await visit("Analytics");
    const volume = page.getByRole("region", { name: "Training volume", exact: true });
    await volume.getByText("View chart data", { exact: true }).click();
    await expect(volume.getByRole("cell", { name: "500", exact: true })).toBeVisible();
    await visit("Goals");
    await page.getByRole("link", { name: "New goal" }).click();
    await page.getByLabel("Goal name").fill("Release fixture weekly target");
    await page.getByLabel("Target (workouts)").fill("2");
    await page.getByRole("button", { name: "Create goal" }).click();
    await expect(
      page.getByRole("progressbar", { name: "Release fixture weekly target progress" }),
    ).toHaveAttribute("value", "50");
    await expect(page.getByText("1 workout / 2 workouts", { exact: true })).toBeVisible();
    await auditWorkspace("created goal with real progress");
  });

  await test.step("Sign out and confirm direct private navigation requires a session", async () => {
    await signOut();
    await page.goto("/app/workouts");
    await expect(page).toHaveURL(/\/login$/);
  });
});
