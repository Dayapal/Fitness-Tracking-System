import { expect, test } from "@playwright/test";

test("shows live API and database status through the frontend proxy", async ({ page, request }) => {
  const health = await request.get("/api/v1/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ data: { status: "ok" } });

  await page.goto("/status");
  await expect(page.getByRole("heading", { name: "System status" })).toBeVisible();
  const authEnabled = Boolean(process.env.REPMETRICS_TEST_MONGODB_URI);
  await expect(page.getByText("Operational", { exact: true })).toHaveCount(authEnabled ? 2 : 1);
  if (!authEnabled) await expect(page.getByText("Unavailable", { exact: true })).toBeVisible();

  const recheck = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/health/ready"),
  );
  await page.getByRole("button", { name: "Check again" }).click();
  expect((await recheck).status()).toBe(authEnabled ? 200 : 503);
});
