import type { FullConfig } from "@playwright/test";
import { openDatabase } from "../../server/src/database.ts";

export default async function teardown(config: FullConfig) {
  const uri: unknown = config.metadata.authTestDatabase;
  if (typeof uri !== "string") return;
  const connection = await openDatabase(uri);
  try {
    await connection?.dropDatabase();
  } finally {
    await connection?.close();
  }
}
