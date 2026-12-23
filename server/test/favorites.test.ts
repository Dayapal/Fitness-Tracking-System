import { randomBytes, randomUUID } from "node:crypto";
import {
  authResponseSchema,
  exerciseListResponseSchema,
  favoriteIdsResponseSchema,
  favoriteListResponseSchema,
  favoriteWriteResponseSchema,
} from "@repmetrics/shared";
import type { Connection } from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createTestDatabaseUri } from "../../tests/database.ts";
import { createApp } from "../src/app.ts";
import { createAuthService } from "../src/auth/service.ts";
import { openDatabase } from "../src/database.ts";
import { importExerciseCatalog } from "../src/exercises/seed.ts";
import { createExerciseService } from "../src/exercises/service.ts";
import { createFavoriteService } from "../src/learning/favorites.ts";

const uri = createTestDatabaseUri("api");
const origin = "http://127.0.0.1:5178";

describe.skipIf(!uri)("favorites, library filters, sort, and CSP headers", () => {
  let database: Connection | null;
  let first: string;
  let second: string;
  let api: ReturnType<typeof request>;

  beforeAll(async () => {
    database = await openDatabase(uri);
    if (!database) throw new Error("Missing integration database.");
    const auth = await createAuthService(database, randomBytes(32));
    const exercises = await createExerciseService(database);
    const favorites = await createFavoriteService(database);
    await importExerciseCatalog(database);
    api = request(
      createApp({
        checkReadiness: async () => true,
        logger: { info: vi.fn(), error: vi.fn() },
        authentication: { origin, service: auth },
        exercises,
        favorites,
      }),
    );
    const register = async () => {
      const response = await api
        .post("/api/v1/auth/register")
        .set("Origin", origin)
        .send({
          email: `${randomUUID()}@example.test`,
          displayName: "Favorites Tester",
          password: randomBytes(24).toString("base64url"),
        })
        .expect(201);
      return authResponseSchema.parse(response.body).data.accessToken;
    };
    [first, second] = await Promise.all([register(), register()]);
  }, 20_000);

  afterAll(async () => {
    if (!database) return;
    try {
      await database.dropDatabase();
    } finally {
      await database.close();
    }
  });

  const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

  it("allows verified Wikimedia images and privacy-enhanced YouTube embeds in CSP without wildcards", async () => {
    const response = await api.get("/api/v1/health").expect(200);
    const csp = response.headers["content-security-policy"] ?? "";
    expect(csp).toContain(
      "img-src 'self' data: https://upload.wikimedia.org https://thumb.wikimedia.org",
    );
    expect(csp).toContain("frame-src 'self' https://www.youtube-nocookie.com");
    expect(csp).not.toContain("img-src *");
    expect(csp).not.toContain("frame-src *");
  });

  it("filters legacy catalog exercises by inferred library and supports difficulty sort", async () => {
    const bodyweight = exerciseListResponseSchema.parse(
      (
        await api
          .get("/api/v1/exercises?library=bodyweight&limit=100")
          .set(bearer(first))
          .expect(200)
      ).body,
    );
    expect(bodyweight.data.length).toBeGreaterThan(0);
    expect(
      bodyweight.data.every(
        (entry) => entry.equipment.length === 1 && entry.equipment[0] === "none",
      ),
    ).toBe(true);

    const gym = exerciseListResponseSchema.parse(
      (await api.get("/api/v1/exercises?library=gym&limit=100").set(bearer(first)).expect(200))
        .body,
    );
    expect(gym.data.length).toBeGreaterThan(0);
    expect(
      gym.data.every((entry) => !(entry.equipment.length === 1 && entry.equipment[0] === "none")),
    ).toBe(true);

    const page1 = exerciseListResponseSchema.parse(
      (await api.get("/api/v1/exercises?sort=difficulty&limit=5").set(bearer(first)).expect(200))
        .body,
    );
    expect(page1.data).toHaveLength(5);
    expect(page1.data[0]?.difficulty).toBe("beginner");
    expect(page1.meta.nextCursor).toBeTruthy();

    const page2 = exerciseListResponseSchema.parse(
      (
        await api
          .get(`/api/v1/exercises?sort=difficulty&limit=5&cursor=${page1.meta.nextCursor}`)
          .set(bearer(first))
          .expect(200)
      ).body,
    );
    expect(page2.data).toHaveLength(5);
    expect(new Set([...page1.data, ...page2.data].map((item) => item.id)).size).toBe(10);
  });

  it("manages owner-scoped favorites idempotently and isolates users", async () => {
    const list = exerciseListResponseSchema.parse(
      (await api.get("/api/v1/exercises?limit=2").set(bearer(first)).expect(200)).body,
    );
    const exerciseId = list.data[0]!.id;

    expect(
      favoriteIdsResponseSchema.parse(
        (await api.get("/api/v1/favorites/ids").set(bearer(first)).expect(200)).body,
      ).data,
    ).toEqual([]);

    const saved = favoriteWriteResponseSchema.parse(
      (await api.post("/api/v1/favorites").set(bearer(first)).send({ exerciseId }).expect(201))
        .body,
    );
    expect(saved.data.exerciseId).toBe(exerciseId);

    // Idempotent duplicate add
    await api.post("/api/v1/favorites").set(bearer(first)).send({ exerciseId }).expect(201);

    const idsFirst = favoriteIdsResponseSchema.parse(
      (await api.get("/api/v1/favorites/ids").set(bearer(first)).expect(200)).body,
    );
    expect(idsFirst.data).toEqual([exerciseId]);

    const idsSecond = favoriteIdsResponseSchema.parse(
      (await api.get("/api/v1/favorites/ids").set(bearer(second)).expect(200)).body,
    );
    expect(idsSecond.data).toEqual([]);

    const hydrated = favoriteListResponseSchema.parse(
      (await api.get("/api/v1/favorites").set(bearer(first)).expect(200)).body,
    );
    expect(hydrated.data).toHaveLength(1);
    expect(hydrated.data[0]?.id).toBe(exerciseId);

    await api.delete(`/api/v1/favorites/${exerciseId}`).set(bearer(first)).expect(204);
    await api.delete(`/api/v1/favorites/${exerciseId}`).set(bearer(first)).expect(204);
    expect(
      favoriteIdsResponseSchema.parse(
        (await api.get("/api/v1/favorites/ids").set(bearer(first)).expect(200)).body,
      ).data,
    ).toEqual([]);

    await api
      .post("/api/v1/favorites")
      .set(bearer(first))
      .send({ exerciseId: "507f1f77bcf86cd799439099" })
      .expect(404);
  });
});
