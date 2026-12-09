import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("updates account settings, searches workouts, downloads data, changes password, and deletes the account", async ({
  page,
}) => {
  test.setTimeout(120_000);
  test.skip(
    !process.env.REPMETRICS_TEST_MONGODB_URI,
    "Start the local replica set for account tests.",
  );
  const email = randomUUID() + "@example.test";
  const password = randomBytes(24).toString("base64url");
  const newPassword = randomBytes(24).toString("base64url");
  await page.setViewportSize({ width: 320, height: 800 });

  async function navigate(name: string) {
    await page.getByRole("button", { name: "Open navigation" }).click();
    await page
      .getByRole("dialog", { name: "Workspace" })
      .getByRole("link", { name, exact: true })
      .click();
  }

  await page.goto("/login");
  await page.getByRole("link", { name: "Forgot password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot password" })).toBeVisible();
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Request reset link" }).click();
  await expect(page.getByRole("alert")).toContainText("Password recovery is unavailable");

  await page.goto("/register");
  await page.getByRole("textbox", { name: "Display name" }).fill("Settings browser fixture");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page.getByRole("heading", { name: "Training overview" })).toBeVisible();

  await navigate("Profile");
  await page.getByRole("textbox", { name: "Display name" }).fill("Updated fixture athlete");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByRole("status")).toHaveText("Profile saved");
  await page.reload();
  await expect(page.getByRole("cell", { name: "Updated fixture athlete" })).toBeVisible();

  await navigate("Templates");
  await page.getByRole("button", { name: "Copy starter Push Day" }).click();
  await page.getByRole("link", { name: "Open template Push Day" }).click();
  await page
    .getByRole("region", { name: "Barbell Bench Press" })
    .getByRole("group", { name: "Default set 1" })
    .getByLabel("Load (kg)")
    .fill("50");
  await page.getByRole("button", { name: "Save template" }).click();
  await page.getByRole("link", { name: "Open template Push Day" }).click();
  await page.getByRole("button", { name: "Start workout", exact: true }).click();
  const set = page
    .getByRole("region", { name: "Barbell Bench Press" })
    .getByRole("group", { name: "Set 1" });
  await expect(set.getByLabel("Load (kg)")).toHaveValue("50");
  await set.getByRole("checkbox", { name: "Complete set 1" }).check();
  await page.getByRole("button", { name: "Finish workout" }).click();
  await expect(page.getByRole("heading", { name: "Push Day" })).toBeVisible();
  await navigate("Workouts");
  await page.getByRole("textbox", { name: "Search by title or exercise" }).fill("bench press");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page.getByRole("heading", { name: "Push Day" })).toBeVisible();

  await navigate("Preferences");
  await expect(page.getByRole("heading", { name: "Download your data" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  for (const format of ["CSV", "JSON"]) {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download " + format }).click();
    const download = await pending;
    expect(download.suggestedFilename()).toBe("repmetrics." + format.toLowerCase());
    const text = await readFile(await download.path(), "utf8");
    expect(text).toContain("Push Day");
  }

  const passwordPanel = page.getByRole("region", { name: "Password", exact: true });
  await passwordPanel.getByLabel("Current password").fill(password);
  await passwordPanel.getByLabel("New password", { exact: true }).fill(newPassword);
  await passwordPanel.getByLabel("Confirm new password").fill(newPassword);
  await passwordPanel.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Password changed" })).toBeVisible();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Training overview" })).toBeVisible();

  await navigate("Preferences");
  await page.getByRole("button", { name: "Delete account" }).click();
  const confirmation = page.getByRole("dialog", { name: "Delete your account?" });
  await confirmation.getByLabel("Current password").fill(newPassword);
  await confirmation.getByRole("button", { name: "Permanently delete" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Account deletion started" }),
  ).toBeVisible();
  await page.goto("/app/profile");
  await expect(page).toHaveURL(/\/login$/);
});
