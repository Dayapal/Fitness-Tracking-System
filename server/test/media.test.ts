import { exerciseMediaSchema, exerciseVideoSchema } from "@repmetrics/shared";
import { describe, expect, it } from "vitest";
import { exerciseCatalog } from "../src/exercises/catalog.ts";
import { verifiedCatalogMedia } from "../src/exercises/catalog-media.ts";

const allowedImageOrigins = new Set([
  "https://upload.wikimedia.org",
  "https://thumb.wikimedia.org",
]);

describe("Phase 18 verified media and video catalog", () => {
  it("maps only to real catalog keys with allowlisted open-license image origins and verified metadata", () => {
    const catalogKeys = new Set(exerciseCatalog.map((entry) => entry.catalogKey));
    const entries = Object.entries(verifiedCatalogMedia);
    expect(entries.length).toBeGreaterThanOrEqual(40);

    for (const [key, bundle] of entries) {
      expect(catalogKeys.has(key), `Media references unknown catalogKey: ${key}`).toBe(true);
      for (const rawImage of bundle.media ?? []) {
        const image = exerciseMediaSchema.parse(rawImage);
        expect(image.verified).toBe(true);
        expect(allowedImageOrigins.has(new URL(image.url).origin)).toBe(true);
        expect(image.sourceUrl.startsWith("https://commons.wikimedia.org/")).toBe(true);
        expect(image.license).toMatch(/CC|Public domain|PD/i);
        expect(image.attribution.length).toBeGreaterThan(1);
      }
      for (const rawVideo of bundle.videos ?? []) {
        const video = exerciseVideoSchema.parse(rawVideo);
        expect(video.verified).toBe(true);
        expect(video.sourceUrl).toBe(`https://www.youtube.com/watch?v=${video.videoId}`);
      }
    }
  });
});
