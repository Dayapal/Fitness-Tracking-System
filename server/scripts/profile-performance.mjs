import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as pause } from "node:timers/promises";
import { chromium, expect, request } from "@playwright/test";
import { Types } from "mongoose";
import { openDatabase } from "../dist/database.js";
import { importExerciseCatalog } from "../dist/exercises/seed.js";

const configuration = process.env.REPMETRICS_TEST_MONGODB_URI;
assert.ok(configuration, "Set REPMETRICS_TEST_MONGODB_URI to a dedicated loopback replica set.");
const uri = new URL(configuration);
assert.equal(uri.protocol, "mongodb:");
assert.equal(uri.hostname, "127.0.0.1");
assert.ok(!uri.username && !uri.password && uri.searchParams.has("replicaSet"));
uri.pathname = "/repmetrics_test_performance_" + randomUUID().replaceAll("-", "");
const database = await openDatabase(uri.href);
assert.ok(database?.db);
const db = database.db;
const origin = "http://127.0.0.1:4302";
const appDirectory = new URL("../..", import.meta.url);
const today = new Date();
today.setUTCHours(0, 0, 0, 0);
const shift = (date, days) => new Date(date.getTime() + days * 86_400_000);
const day = (date) => date.toISOString().slice(0, 10);
const range = "from=" + day(shift(today, -29)) + "&to=" + day(shift(today, 1));
const history = db.collection("workouts");
const goals = db.collection("goals");

function stats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const at = (ratio) => Number(sorted[Math.ceil(sorted.length * ratio) - 1].toFixed(2));
  return { median: at(0.5), p95: at(0.95) };
}

function queryPlan(explain) {
  const result = explain.stages?.find((stage) => stage.$cursor)?.$cursor ?? explain;
  const names = new Set();
  const stages = new Set();
  function visit(node) {
    if (!node || typeof node !== "object") return;
    if (node.indexName) names.add(node.indexName);
    if (node.stage) stages.add(node.stage);
    for (const child of Object.values(node)) visit(child);
  }
  visit(result.queryPlanner.winningPlan.queryPlan ?? result.queryPlanner.winningPlan);
  const { nReturned, totalDocsExamined, totalKeysExamined } = result.executionStats;
  return {
    nReturned,
    totalDocsExamined,
    totalKeysExamined,
    indexes: [...names],
    stages: [...stages],
  };
}

async function seedHistory(accounts) {
  const moves = await db
    .collection("exercises")
    .find({
      ownerId: null,
      measurementType: "weighted",
    })
    .sort({ catalogKey: 1 })
    .limit(6)
    .toArray();
  assert.equal(moves.length, 6);
  for (const [tenant, ownerId] of accounts.entries()) {
    const count = tenant === 0 ? 2_000 : 150;
    for (let start = 0; start < count; start += 100) {
      await history.insertMany(
        Array.from({ length: Math.min(100, count - start) }, (_, offset) => {
          const index = start + offset;
          const completedAt = new Date(
            shift(today, -1 - Math.floor(index / 2)).getTime() + (index % 2 ? 18 : 7) * 3_600_000,
          );
          return {
            ownerId,
            status: "completed",
            revision: 0,
            title: "Development fixture session " + index,
            titleSearch: "development fixture session " + index,
            notes: "Synthetic benchmark fixture.",
            startedAt: new Date(completedAt.getTime() - 2_700_000),
            completedAt,
            durationSeconds: 2700,
            exercises: moves.map(
              ({ _id, name, measurementType, primaryMuscle, secondaryMuscles }, exercise) => ({
                entryId: randomUUID(),
                exerciseId: _id,
                snapshot: { name, measurementType, primaryMuscle, secondaryMuscles },
                sets: Array.from({ length: 4 }, (_, set) => ({
                  setId: randomUUID(),
                  completed: true,
                  reps: 4 + ((index + set) % 8),
                  loadGrams: 30_000 + exercise * 2500 + ((count - index) % 60) * 500,
                })),
              }),
            ),
          };
        }),
      );
    }
  }
  const monday = shift(today, -((today.getUTCDay() + 6) % 7));
  await goals.insertMany(
    Array.from({ length: 120 }, (_, index) => {
      const start = shift(monday, -Math.max(0, index - 8) * 7);
      return {
        ownerId: accounts[0],
        type: "weeklyWorkouts",
        name: "Development fixture goal " + index,
        target: index < 9 ? 100 : 4,
        timezone: "UTC",
        windowStart: day(start),
        windowEndExclusive: day(shift(start, 7)),
        archivedAt: null,
        createdAt: new Date(today.getTime() - index * 1000),
      };
    }),
  );
}

let child, childExit, api, browser;
try {
  const portCheck = createServer();
  const listening = once(portCheck, "listening");
  portCheck.listen(4302, "127.0.0.1");
  await listening;
  await new Promise((resolve) => portCheck.close(resolve));
  await importExerciseCatalog(database);
  child = spawn(process.execPath, ["server/dist/index.js", "--serve-client"], {
    cwd: appDirectory,
    windowsHide: true,
    stdio: "ignore",
    env: {
      ...process.env,
      NODE_ENV: "test",
      API_HOST: "127.0.0.1",
      API_PORT: "4302",
      MONGODB_URI: uri.href,
      APP_ORIGIN: origin,
      AUTH_JWT_SECRET: randomBytes(32).toString("base64url"),
      TRUSTED_PROXY_CIDRS: "",
      RESEND_API_KEY: "",
      RECOVERY_FROM_EMAIL: "",
    },
  });
  childExit = once(child, "exit");
  let ready = false;
  for (let attempt = 0; attempt < 120; attempt++) {
    if (child.exitCode !== null) break;
    const response = await fetch(origin + "/api/v1/health/ready").catch(() => null);
    if (response?.ok) {
      ready = true;
      break;
    }
    await pause(200);
  }
  assert.ok(ready, "The compiled API did not start on loopback port 4302.");
  api = await request.newContext({ baseURL: origin, extraHTTPHeaders: { Origin: origin } });
  const profile = {
    email: randomUUID() + "@example.test",
    password: randomBytes(24).toString("base64url"),
  };
  const accounts = [];
  let accessToken;
  for (let tenant = 0; tenant < 5; tenant++) {
    const registered = await api.post("/api/v1/auth/register", {
      data: {
        ...profile,
        email: tenant === 0 ? profile.email : randomUUID() + "@example.test",
        displayName: "Performance development fixture " + tenant,
      },
    });
    assert.equal(registered.status(), 201);
    const { data } = await registered.json();
    if (tenant === 0) accessToken = data.accessToken;
    accounts.push(new Types.ObjectId(data.user.id));
  }
  const auth = { Authorization: "Bearer " + accessToken };
  assert.ok(
    (
      await api.patch("/api/v1/users/me", {
        headers: auth,
        data: { preferences: { units: "metric", timezone: "UTC" }, completeOnboarding: true },
      })
    ).ok(),
  );
  await seedHistory(accounts);

  const samples = {};
  for (const [name, endpoint] of Object.entries({
    workouts: "/workouts?limit=25",
    goals: "/goals?limit=6",
    activeGoals: "/goals?limit=6&status=active",
    overview: "/analytics/overview?" + range,
    maxLoad: "/records?kind=maxLoad&limit=100",
  })) {
    const values = [];
    let coldMs = 0;
    for (let sample = 0; sample < 12; sample++) {
      const start = performance.now();
      const response = await api.get("/api/v1" + endpoint, { headers: auth, timeout: 30_000 });
      assert.equal(response.status(), 200, endpoint);
      const { data } = await response.json();
      if (name === "workouts") assert.equal(data.length, 25);
      if (name.endsWith("Goals") || name === "goals") assert.equal(data.length, 6);
      if (name === "overview") assert.equal(data.totals.workouts, 58);
      if (name === "maxLoad") assert.equal(data.length, 6);
      const duration = performance.now() - start;
      if (sample === 0) coldMs = Number(duration.toFixed(2));
      if (sample > 1) values.push(duration);
    }
    samples[name] = { coldMs, ...stats(values) };
  }

  const ownerId = accounts[0];
  const match = { ownerId, status: "completed" };
  const sort = { completedAt: -1, _id: -1 };
  const fields = {
    title: 1,
    startedAt: 1,
    completedAt: 1,
    durationSeconds: 1,
    exerciseCount: { $size: "$exercises" },
  };
  const projected = [{ $match: match }, { $sort: sort }, { $limit: 26 }, { $project: fields }];
  const documents = (rows) => Buffer.byteLength(JSON.stringify(rows));
  const plans = {
    workoutFind: queryPlan(
      await history.find(match).sort(sort).limit(26).explain("executionStats"),
    ),
    workoutProjection: queryPlan(await history.aggregate(projected).explain("executionStats")),
    goalFind: queryPlan(
      await goals.find({ ownerId }).sort({ createdAt: -1, _id: -1 }).explain("executionStats"),
    ),
    goalPage: queryPlan(
      await goals
        .find({ ownerId })
        .sort({ createdAt: -1, _id: -1 })
        .limit(7)
        .explain("executionStats"),
    ),
    workoutResultJsonBytes: documents(await history.find(match).sort(sort).limit(26).toArray()),
    projectedWorkoutResultJsonBytes: documents(await history.aggregate(projected).toArray()),
  };

  browser = await chromium.launch();
  const browserSamples = {};
  for (const [name, path, heading] of [
    ["landing", "/", "Make progress visible."],
    ["dashboard", "/app/dashboard?" + range, "Training overview"],
  ]) {
    const values = [];
    for (let sample = 0; sample < 4; sample++) {
      const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
      try {
        if (name === "dashboard") {
          const session = await context.request.post(origin + "/api/v1/auth/login", {
            headers: { Origin: origin },
            data: profile,
          });
          assert.equal(session.status(), 200);
        }
        const page = await context.newPage();
        const policyErrors = [];
        page.on("console", (message) => {
          if (message.text().includes("Content Security Policy")) policyErrors.push(message.type());
        });
        const start = performance.now();
        await page.goto(origin + path);
        await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible({
          timeout: 15_000,
        });
        if (name === "dashboard") {
          await expect(page.locator("canvas").first()).toBeVisible({ timeout: 15_000 });
          await expect(
            page.getByRole("region", { name: "Goal progress" }).getByRole("progressbar").first(),
          ).toBeVisible({ timeout: 15_000 });
          await expect(
            page.getByRole("region", { name: "Strength progression" }).locator("canvas"),
          ).toBeVisible({ timeout: 15_000 });
        }
        const elapsedMs = performance.now() - start;
        const resources = await page.evaluate(() =>
          performance.getEntriesByType("resource").map(({ name, encodedBodySize }) => {
            const url = new URL(name);
            return { path: url.pathname, encodedBodySize };
          }),
        );
        assert.equal(policyErrors.length, 0);
        if (sample > 0)
          values.push({
            elapsedMs: Number(elapsedMs.toFixed(2)),
            jsRequests: resources.filter(({ path }) => path.endsWith(".js")).length,
            jsEncodedBytes: resources
              .filter(({ path }) => path.endsWith(".js"))
              .reduce((size, resource) => size + resource.encodedBodySize, 0),
            apiRequests: resources.filter(({ path }) => path.startsWith("/api/v1/")).length,
          });
      } finally {
        await context.close();
      }
    }
    browserSamples[name] = values;
  }
  console.log(
    JSON.stringify(
      {
        dataset: { accounts: 5, workouts: 2600, sets: 62_400, goals: 120 },
        samples,
        plans,
        browserSamples,
      },
      null,
      2,
    ),
  );
} finally {
  try {
    await Promise.allSettled([browser?.close(), api?.dispose()]);
    if (child && child.exitCode === null && child.signalCode === null) child.kill();
    if (childExit) await childExit;
  } finally {
    try {
      await database.dropDatabase();
    } finally {
      await database.close();
    }
  }
}
