import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";
import { createTestDatabaseUri } from "./tests/database.ts";

const authTestDatabase = createTestDatabaseUri("browser");
const browserOrigin = "http://127.0.0.1:4173";

const apiEnvironment = {
  API_HOST: "127.0.0.1",
  API_PORT: "4301",
  MONGODB_URI: authTestDatabase ?? "",
  NODE_ENV: "test",
  APP_ORIGIN: authTestDatabase ? browserOrigin : "",
  AUTH_JWT_SECRET: authTestDatabase ? randomBytes(32).toString("base64url") : "",
};

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: browserOrigin, browserName: "chromium" },
  metadata: { authTestDatabase },
  globalSetup: "./tests/e2e/db-setup.ts",
  globalTeardown: "./tests/e2e/db-teardown.ts",
  webServer: [
    {
      command: "node src/index.ts",
      cwd: "server",
      env: apiEnvironment,
      url: "http://127.0.0.1:4301/api/v1/health",
    },
    {
      command: "npm run dev --workspace @repmetrics/client -- --port 4173",
      env: { API_PORT: apiEnvironment.API_PORT },
      url: "http://127.0.0.1:4173/",
    },
  ],
});
