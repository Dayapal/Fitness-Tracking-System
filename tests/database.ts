import { randomUUID } from "node:crypto";

export function createTestDatabaseUri(scope: "api" | "browser") {
  const source = process.env.REPMETRICS_TEST_MONGODB_URI;
  if (!source) return undefined;
  const uri = new URL(source);
  if (uri.protocol !== "mongodb:" || uri.hostname !== "127.0.0.1" || uri.username || uri.password) {
    throw new Error("Auth tests require a credential-free loopback MongoDB instance.");
  }
  uri.pathname = `/repmetrics_test_${scope}_${randomUUID().replaceAll("-", "")}`;
  return uri.toString();
}
