import { exerciseInputSchema, yogaRoutineSchema } from "@repmetrics/shared";
import { describe, expect, it } from "vitest";
import { exerciseCatalog } from "../src/exercises/catalog.ts";
import { yogaCatalogEntries } from "../src/exercises/catalog-yoga.ts";
import { yogaRoutinesCatalog } from "../src/yoga/routines-catalog.ts";

describe("Phase 17 yoga poses, pranayama, and routines catalog", () => {
  it("validates all 37 yoga and pranayama entries as timed non-strength items", () => {
    expect(yogaCatalogEntries).toHaveLength(37);
    for (const { catalogKey, ...raw } of yogaCatalogEntries) {
      const entry = exerciseInputSchema.parse(raw);
      expect(catalogKey).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(entry.library).toBe("yoga");
      expect(entry.measurementType).toBe("timed");
      expect(entry.sanskritName).toBeDefined();
      expect(entry.holdSecondsDefault).toBeGreaterThanOrEqual(5);
      expect(entry.safetyNotes?.length).toBeGreaterThan(0);
    }

    const advancedInversions = yogaCatalogEntries.filter(
      (entry) => entry.movementPattern === "inversion" && entry.difficulty === "advanced",
    );
    expect(advancedInversions.map((e) => e.catalogKey).sort()).toEqual([
      "pincha-mayurasana-forearm-stand",
      "sarvangasana-shoulder-stand",
      "sirsasana-headstand",
    ]);
    for (const pose of advancedInversions) {
      expect(pose.safetyNotes?.some((note) => /SUPERVISION|ADVANCED INVERSION/i.test(note))).toBe(
        true,
      );
    }

    const kapalabhati = yogaCatalogEntries.find((entry) => entry.catalogKey === "kapalabhati");
    expect(kapalabhati?.safetyNotes?.some((note) => /PRECAUTION/i.test(note))).toBe(true);
  });

  it("validates all 10 yoga routines and confirms every step resolves to a real catalog key", () => {
    expect(yogaRoutinesCatalog).toHaveLength(10);
    const catalogKeys = new Set(exerciseCatalog.map((entry) => entry.catalogKey));
    const routineKeys = new Set<string>();
    for (const raw of yogaRoutinesCatalog) {
      const routine = yogaRoutineSchema.parse(raw);
      expect(routineKeys.has(routine.routineKey)).toBe(false);
      routineKeys.add(routine.routineKey);
      for (const step of routine.steps) {
        expect(
          catalogKeys.has(step.poseKey),
          `Routine ${routine.routineKey} references unknown poseKey ${step.poseKey}`,
        ).toBe(true);
      }
    }
  });
});
