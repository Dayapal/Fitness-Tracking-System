import {
  exerciseDtoSchema,
  exerciseInputSchema,
  exerciseMediaSchema,
  exerciseVideoSchema,
  inferExerciseLibrary,
} from "@repmetrics/shared";
import { describe, expect, it } from "vitest";

const baseExercise = {
  name: "Push-up",
  primaryMuscle: "chest" as const,
  secondaryMuscles: ["triceps" as const, "shoulders" as const],
  equipment: ["none" as const],
  category: "compound" as const,
  difficulty: "beginner" as const,
  measurementType: "bodyweight" as const,
  instructions: ["Start in a high plank.", "Lower under control and press back up."],
};

describe("Phase 15 learning and media schemas", () => {
  it("accepts legacy exercise records without optional learning fields", () => {
    const parsed = exerciseInputSchema.parse(baseExercise);
    expect(parsed.name).toBe("Push-up");
    expect(inferExerciseLibrary(parsed)).toBe("bodyweight");
    expect(
      inferExerciseLibrary({
        equipment: ["dumbbell", "bench"],
      }),
    ).toBe("gym");
    expect(
      inferExerciseLibrary({
        library: "yoga",
        equipment: ["none"],
      }),
    ).toBe("yoga");
  });

  it("validates enriched exercise metadata, media URLs, and YouTube IDs", () => {
    const dto = exerciseDtoSchema.parse({
      id: "507f1f77bcf86cd799439011",
      isCustom: false,
      ...baseExercise,
      slug: "push-up",
      library: "bodyweight",
      trainingType: "strength",
      movementPattern: "push",
      description: "Foundational upper-body bodyweight pressing exercise.",
      benefits: ["Builds pushing strength across chest, shoulders, and triceps."],
      breathing: "Inhale on the way down and exhale as you press up.",
      commonMistakes: [
        {
          title: "Hips sagging",
          correction: "Brace your core and glutes to keep a straight line.",
        },
      ],
      safetyNotes: ["Stop if you feel sharp wrist or shoulder pain."],
      media: [
        {
          type: "image",
          stage: "setup",
          url: "https://upload.wikimedia.org/wikipedia/commons/example.png",
          alt: "Starting plank position for a push-up",
          sourceUrl: "https://commons.wikimedia.org/wiki/File:Example.png",
          attribution: "Example Author",
          license: "CC BY-SA 4.0",
          verified: true,
        },
      ],
      videos: [
        {
          title: "How to do a push-up",
          channelName: "Example Fitness",
          provider: "youtube",
          videoId: "dQw4w9WgXcQ",
          sourceUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          durationSeconds: 120,
          verified: true,
        },
      ],
    });
    expect(dto.media?.[0]?.stage).toBe("setup");
    expect(dto.videos?.[0]?.videoId).toBe("dQw4w9WgXcQ");
  });

  it("rejects unsafe media URLs and invalid YouTube video IDs", () => {
    expect(
      exerciseMediaSchema.safeParse({
        type: "image",
        stage: "setup",
        url: "javascript:alert(1)",
        alt: "Unsafe URL",
        sourceUrl: "https://example.com",
        attribution: "Test",
        license: "CC0",
        verified: false,
      }).success,
    ).toBe(false);

    expect(
      exerciseMediaSchema.safeParse({
        type: "image",
        stage: "setup",
        url: "//evil.example/image.png",
        alt: "Protocol-relative URL",
        sourceUrl: "https://example.com",
        attribution: "Test",
        license: "CC0",
        verified: false,
      }).success,
    ).toBe(false);

    expect(
      exerciseVideoSchema.safeParse({
        title: "Bad video ID",
        channelName: "Test",
        provider: "youtube",
        videoId: "not-valid!",
        sourceUrl: "https://www.youtube.com/watch?v=short",
        verified: false,
      }).success,
    ).toBe(false);
  });
});
