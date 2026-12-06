import type { FullConfig } from "@playwright/test";
import { openDatabase } from "../../server/src/database.ts";
import { seedDevelopmentCatalog } from "../../server/src/exercises/seed.ts";

export default async function setup(config: FullConfig) {
  const uri: unknown = config.metadata.authTestDatabase;
  if (typeof uri !== "string") return;
  const connection = await openDatabase(uri);
  if (!connection) throw new Error("The browser test database is unavailable.");
  try {
    await seedDevelopmentCatalog(connection);
  } finally {
    await connection.close();
  }
}
