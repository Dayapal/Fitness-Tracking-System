import { exerciseInputSchema } from "@repmetrics/shared";
import type { Connection } from "mongoose";
import { exerciseCatalog } from "./catalog.ts";
import { initializeExerciseModel, normalizeExerciseName } from "./model.ts";

export async function importExerciseCatalog(
  connection: Connection,
  mode: "development" | "reference" | "enrich" = "development",
) {
  const keys = new Set<string>();
  const names = new Set<string>();
  const records = exerciseCatalog.map(({ catalogKey, ...input }) => {
    const exercise = exerciseInputSchema.parse(input);
    const normalizedName = normalizeExerciseName(exercise.name);
    if (
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(catalogKey) ||
      keys.has(catalogKey) ||
      names.has(normalizedName)
    ) {
      throw new Error("The exercise catalog contains invalid or duplicate catalog identifiers.");
    }
    keys.add(catalogKey);
    names.add(normalizedName);
    return { catalogKey, normalizedName, ...exercise };
  });

  const Exercise = await initializeExerciseModel(connection);
  const when = new Date();
  const operations = records.map(({ catalogKey, ...fields }) => {
    const identity = { catalogKey, ownerId: null, archivedAt: null };
    if (mode === "enrich") {
      const enrichable = {
        ...(fields.slug !== undefined ? { slug: fields.slug } : {}),
        ...(fields.library !== undefined ? { library: fields.library } : {}),
        ...(fields.trainingType !== undefined ? { trainingType: fields.trainingType } : {}),
        ...(fields.movementPattern !== undefined
          ? { movementPattern: fields.movementPattern }
          : {}),
        ...(fields.sanskritName !== undefined ? { sanskritName: fields.sanskritName } : {}),
        ...(fields.description !== undefined ? { description: fields.description } : {}),
        ...(fields.benefits !== undefined ? { benefits: fields.benefits } : {}),
        ...(fields.breathing !== undefined ? { breathing: fields.breathing } : {}),
        ...(fields.alignment !== undefined ? { alignment: fields.alignment } : {}),
        ...(fields.commonMistakes !== undefined ? { commonMistakes: fields.commonMistakes } : {}),
        ...(fields.safetyNotes !== undefined ? { safetyNotes: fields.safetyNotes } : {}),
        ...(fields.modifications !== undefined ? { modifications: fields.modifications } : {}),
        ...(fields.progressions !== undefined ? { progressions: fields.progressions } : {}),
        ...(fields.counterposes !== undefined ? { counterposes: fields.counterposes } : {}),
        ...(fields.flexibilityLevel !== undefined
          ? { flexibilityLevel: fields.flexibilityLevel }
          : {}),
        ...(fields.holdSecondsDefault !== undefined
          ? { holdSecondsDefault: fields.holdSecondsDefault }
          : {}),
        ...(fields.media !== undefined ? { media: fields.media } : {}),
        ...(fields.videos !== undefined ? { videos: fields.videos } : {}),
      };
      const onInsert = { ...identity, ...fields, createdAt: when, updatedAt: when };
      for (const key of Object.keys(enrichable)) delete (onInsert as Record<string, unknown>)[key];
      return {
        updateOne: {
          filter: { catalogKey, ownerId: null },
          update: {
            $set: { ...enrichable, updatedAt: when },
            $setOnInsert: onInsert,
          },
          upsert: true,
        },
      };
    }
    return {
      updateOne: {
        filter: { catalogKey, ownerId: null },
        update:
          mode === "reference"
            ? { $setOnInsert: { ...identity, ...fields, createdAt: when, updatedAt: when } }
            : { $set: fields, $setOnInsert: identity },
        upsert: true,
      },
    };
  });
  const result =
    mode === "reference" || mode === "enrich"
      ? await connection.transaction((session) =>
          Exercise.bulkWrite(operations, { session, timestamps: false }),
        )
      : await Exercise.bulkWrite(operations);
  return {
    total: records.length,
    inserted: result.upsertedCount,
    ...(mode === "enrich" ? { modified: result.modifiedCount } : {}),
  };
}
