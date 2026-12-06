import { randomBytes, randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test.skip(
  !process.env.REPMETRICS_TEST_MONGODB_URI,
  "Start a local replica set and configure the auth test database.",
);

test("guards account routes, registers, restores across reload, signs out, and signs in again", async ({
  page,
  context,
  baseURL,
}) => {
  const email = `${randomUUID()}@example.test`;
  const password = randomBytes(24).toString("base64url");

  await page.goto("/app");
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter your name.")).toBeVisible();
  await page.getByRole("textbox", { name: "Display name" }).fill("Workout Account");
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/app\/onboarding$/);
  await page.getByRole("button", { name: "Finish setup" }).click();
  await expect(page).toHaveURL(/\/app\/dashboard$/);
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("link", { name: "Profile" })
    .click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();

  const authCookies = () => context.cookies(`${baseURL}/api/v1/auth/refresh`);
  const [initial] = await authCookies();
  expect(initial).toMatchObject({ httpOnly: true, path: "/api/v1/auth", sameSite: "Lax" });
  await page.reload();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  const [renewed] = await authCookies();
  expect(renewed?.value).toBeTruthy();
  expect(renewed?.value).not.toBe(initial?.value);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(["repmetrics-theme"]);
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0);

  const secondTab = await context.newPage();
  await secondTab.goto("/app/profile");
  await expect(secondTab.getByText(email, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Account menu" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(secondTab).toHaveURL(/\/login$/);
  expect(await authCookies()).toHaveLength(0);
  await secondTab.close();
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("wrong password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("The email or password is incorrect.");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/app\/dashboard$/);
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("link", { name: "Profile" })
    .click();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
});
