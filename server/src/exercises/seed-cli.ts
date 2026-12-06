import { openDatabase } from "../database.ts";
import { readEnvironment } from "../env.ts";
import { seedDevelopmentCatalog } from "./seed.ts";

async function seed() {
  if (process.env.NODE_ENV === "production") {
    console.error("Use this seed with a development database.");
    process.exitCode = 1;
    return;
  }
  const { MONGODB_URI } = readEnvironment(process.env);
  if (!MONGODB_URI) {
    console.error("Set MONGODB_URI to a development database before seeding the exercise catalog.");
    process.exitCode = 1;
    return;
  }
  const database = await openDatabase(MONGODB_URI);
  if (!database) throw new Error("Development database unavailable.");
  try {
    const { total, inserted } = await seedDevelopmentCatalog(database);
    console.info(`Exercise catalog ready. ${total} entries available, ${inserted} inserted.`);
  } finally {
    await database.close();
  }
}

void seed().catch(() => {
  console.error("Exercise catalog seed failed. Check the development database and configuration.");
  process.exitCode = 1;
});
