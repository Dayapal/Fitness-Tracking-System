import { starterPlanSchema } from "@repmetrics/shared";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.ts";
import { exerciseCatalog } from "../src/exercises/catalog.ts";
import { starterPlansCatalog } from "../src/plans/catalog.ts";
import { yogaRoutinesCatalog } from "../src/yoga/routines-catalog.ts";

describe("Phase 20 training plans catalog and admin RBAC", () => {
  it("validates all 18 starter plans across Home (5), Gym (7), and Yoga (6) with real references", () => {
    expect(starterPlansCatalog).toHaveLength(18);
    expect(starterPlansCatalog.filter((p) => p.category === "home")).toHaveLength(5);
    expect(starterPlansCatalog.filter((p) => p.category === "gym")).toHaveLength(7);
    expect(starterPlansCatalog.filter((p) => p.category === "yoga")).toHaveLength(6);

    const exerciseKeys = new Set(exerciseCatalog.map((item) => item.catalogKey));
    const routineKeys = new Set(yogaRoutinesCatalog.map((item) => item.routineKey));
    const seenPlanKeys = new Set<string>();

    for (const raw of starterPlansCatalog) {
      const plan = starterPlanSchema.parse(raw);
      expect(seenPlanKeys.has(plan.planKey)).toBe(false);
      seenPlanKeys.add(plan.planKey);
      for (const item of plan.schedule) {
        if (item.routineKey) {
          expect(
            routineKeys.has(item.routineKey),
            `Plan ${plan.planKey} references unknown routineKey ${item.routineKey}`,
          ).toBe(true);
        }
        for (const key of item.exerciseKeys ?? []) {
          expect(
            exerciseKeys.has(key),
            `Plan ${plan.planKey} references unknown exerciseKey ${key}`,
          ).toBe(true);
        }
      }
    }
  });

  it("blocks unauthenticated requests to admin content management routes", async () => {
    const app = createApp({
      checkReadiness: async () => true,
      logger: { info: vi.fn(), error: vi.fn() },
    });
    const res = await request(app).get("/api/v1/admin/content/exercises");
    expect(res.status).toBe(503);
  });
});
