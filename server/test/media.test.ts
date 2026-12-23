import { exerciseMediaSchema, exerciseVideoSchema } from "@repmetrics/shared";
import { describe, expect, it } from "vitest";
import { exerciseCatalog } from "../src/exercises/catalog.ts";
import { verifiedCatalogMedia } from "../src/exercises/catalog-media.ts";

const allowedImageOrigins = new Set([
  "https://upload.wikimedia.org",
  "https://thumb.wikimedia.org",
  "https://wger.de",
]);

describe("Phase 18 verified media and video catalog", () => {
  it("maps only to real catalog keys with unique allowlisted open-license images and verified videos", () => {
    const catalogKeys = new Set(exerciseCatalog.map((entry) => entry.catalogKey));
    const entries = Object.entries(verifiedCatalogMedia);
    const seenUrls = new Set<string>();
    let withImages = 0;
    let multiStage = 0;
    let withVideos = 0;

    expect(entries.length).toBeGreaterThanOrEqual(120);

    for (const [key, bundle] of entries) {
      expect(catalogKeys.has(key), `Media references unknown catalogKey: ${key}`).toBe(true);
      if (bundle.media?.length) {
        withImages++;
        if (bundle.media.length > 1) multiStage++;
      }
      if (bundle.videos?.length) withVideos++;
      for (const rawImage of bundle.media ?? []) {
        const image = exerciseMediaSchema.parse(rawImage);
        expect(image.verified).toBe(true);
        expect(allowedImageOrigins.has(new URL(image.url).origin)).toBe(true);
        expect(
          image.sourceUrl.startsWith("https://commons.wikimedia.org/") ||
            image.sourceUrl.startsWith("https://wger.de/en/exercise/"),
        ).toBe(true);
        expect(image.license).toMatch(/CC|Public domain|PD|ODbL/i);
        expect(image.attribution.length).toBeGreaterThan(1);
        expect(seenUrls.has(image.url), `Duplicate image URL reused for ${key}: ${image.url}`).toBe(
          false,
        );
        seenUrls.add(image.url);
      }
      for (const rawVideo of bundle.videos ?? []) {
        const video = exerciseVideoSchema.parse(rawVideo);
        expect(video.verified).toBe(true);
        expect(video.sourceUrl).toBe(`https://www.youtube.com/watch?v=${video.videoId}`);
      }
    }

    expect(withImages).toBeGreaterThanOrEqual(120);
    expect(multiStage).toBeGreaterThanOrEqual(65);
    expect(withVideos).toBeGreaterThanOrEqual(25);
  });
});
