import { exerciseInputSchema } from "@repmetrics/shared";
import type { Connection } from "mongoose";
import { developmentCatalog } from "./catalog.ts";
import { initializeExerciseModel, normalizeExerciseName } from "./model.ts";

export async function seedDevelopmentCatalog(connection: Connection) {
  const keys = new Set<string>();
  const names = new Set<string>();
  const records = developmentCatalog.map(({ catalogKey, ...input }) => {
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
  const result = await Exercise.bulkWrite(
    records.map(({ catalogKey, ...fields }) => ({
      updateOne: {
        filter: { catalogKey, ownerId: null },
        update: { $set: fields, $setOnInsert: { catalogKey, ownerId: null, archivedAt: null } },
        upsert: true,
      },
    })),
  );
  return { total: records.length, inserted: result.upsertedCount };
}
