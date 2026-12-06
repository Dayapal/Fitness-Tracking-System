import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("renders the public site at 320 px, remembers appearance, and recovers from an unknown route", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Make progress visible." })).toBeVisible();
  const athlete = page.getByRole("img", { name: /strength athlete/ });
  await expect(athlete).toBeVisible();
  await expect
    .poll(() =>
      athlete.evaluate((element) =>
        element instanceof HTMLImageElement ? element.naturalWidth : 0,
      ),
    )
    .toBe(1536);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  const appearance = page.getByRole("button", { name: "Appearance" });
  await appearance.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(
    await page.locator("body").evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe("rgb(9, 9, 11)");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.goto("/missing-link");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Go to home" }).click();
  await expect(page.getByRole("heading", { name: "Make progress visible." })).toBeVisible();
});

test("persists onboarding and appearance, keeps failed inputs, and supports keyboard navigation", async ({
  page,
}) => {
  test.skip(
    !process.env.REPMETRICS_TEST_MONGODB_URI,
    "Start the local replica set for onboarding tests.",
  );
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/register");
  await page.getByRole("textbox", { name: "Display name" }).fill("Workspace Athlete");
  await page.getByRole("textbox", { name: "Email" }).fill(`${randomUUID()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill(randomBytes(24).toString("base64url"));
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/app\/onboarding$/);
  await page.getByRole("radio", { name: "Pounds (lb)" }).check();
  await page.getByLabel("Time zone", { exact: true }).selectOption("America/New_York");
  await page.getByLabel("Appearance", { exact: true }).selectOption("dark");
  const me = "**/api/v1/users/me";
  await page.route(me, (route) =>
    route.request().method() === "PATCH" ? route.abort() : route.continue(),
  );
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("alert")).toContainText("Try again");
  await expect(page.getByRole("radio", { name: "Pounds (lb)" })).toBeChecked();
  await expect(page.getByLabel("Time zone", { exact: true })).toHaveValue("America/New_York");
  await page.unroute(me);

  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(/\/app\/dashboard$/);
  await expect(page.getByText("No completed workouts")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Pounds (lb)" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "America/New York" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

  const navigation = page.getByRole("button", { name: "Open navigation" });
  await navigation.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Workspace" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(navigation).toBeFocused();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").getByRole("link", { name: "Preferences" }).click();
  await expect(page.getByRole("heading", { name: "Preferences" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Pounds (lb)" })).toBeChecked();
  await page.getByRole("radio", { name: "Kilograms (kg)" }).check();
  await page.getByRole("button", { name: "Save preferences" }).click();
  await expect(page.getByRole("status")).toHaveText("Preferences saved");
  await page.getByRole("button", { name: "Appearance" }).click();
  await page.getByRole("menuitemradio", { name: "Light" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.reload();
  await expect(page.getByRole("heading", { name: "Preferences" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Kilograms (kg)" })).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.setViewportSize({ width: 1280, height: 820 });
  const collapse = page.getByRole("button", { name: "Collapse sidebar" });
  await expect(collapse).toHaveAttribute("aria-expanded", "true");
  await collapse.click();
  await expect(page.getByRole("button", { name: "Expand sidebar" })).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("link", { name: "Overview" })
    .click();
  await expect(page.getByRole("heading", { name: "Training overview" })).toBeVisible();
});
