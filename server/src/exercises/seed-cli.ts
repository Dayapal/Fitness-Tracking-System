import { openDatabase } from "../database.ts";
import { readEnvironment } from "../env.ts";
import { importExerciseCatalog } from "./seed.ts";

async function seed() {
  const args = process.argv.slice(2);
  const referenceImport = args.length === 1 && args[0] === "--reference-catalog";
  if ((args.length || process.env.NODE_ENV === "production") && !referenceImport) {
    console.error("Use --reference-catalog to explicitly import shared exercises in production.");
    process.exitCode = 1;
    return;
  }
  const { MONGODB_URI } = readEnvironment(process.env);
  if (!MONGODB_URI) {
    console.error(
      "Set MONGODB_URI to the intended database before importing the exercise catalog.",
    );
    process.exitCode = 1;
    return;
  }
  const database = await openDatabase(MONGODB_URI);
  if (!database) throw new Error("Target database unavailable.");
  try {
    const { total, inserted } = await importExerciseCatalog(
      database,
      referenceImport ? "reference" : "development",
    );
    console.info(`Exercise catalog ready. ${total} entries available, ${inserted} inserted.`);
  } finally {
    await database.close();
  }
}

void seed().catch(() => {
  console.error("Exercise catalog import failed. Check the target database and configuration.");
  process.exitCode = 1;
});
