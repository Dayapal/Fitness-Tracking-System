import { exerciseInputSchema } from "@repmetrics/shared";
import type { Connection } from "mongoose";
import { exerciseCatalog } from "./catalog.ts";
import { initializeExerciseModel, normalizeExerciseName } from "./model.ts";

export async function importExerciseCatalog(
  connection: Connection,
  mode: "development" | "reference" = "development",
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
    mode === "reference"
      ? await connection.transaction((session) =>
          Exercise.bulkWrite(operations, { session, timestamps: false }),
        )
      : await Exercise.bulkWrite(operations);
  return { total: records.length, inserted: result.upsertedCount };
}
