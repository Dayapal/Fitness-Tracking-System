import { setTimeout } from "node:timers/promises";
import mongoose from "mongoose";

const setName = "repmetrics";
const address = "localhost:37017";
const client = new mongoose.mongo.MongoClient(
  "mongodb://127.0.0.1:37017/admin?directConnection=true",
  { serverSelectionTimeoutMS: 2000 },
);

try {
  const admin = client.db("admin");
  const initial = await admin.command({ hello: 1 });
  if (!initial.setName && initial.isreplicaset) {
    await admin.command({
      replSetInitiate: { _id: setName, members: [{ _id: 0, host: address }] },
    });
  } else if (initial.setName !== setName || initial.hosts?.join(",") !== address) {
    throw new Error("Expected the dedicated RepMetrics replica set on port 37017.");
  }

  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    const hello = await admin.command({ hello: 1 });
    if (hello.isWritablePrimary) break;
    await setTimeout(250);
  }

  const ready = await admin.command({ hello: 1 });
  if (!ready.isWritablePrimary) throw new Error("Replica set did not elect a primary in time.");
  console.info("RepMetrics local replica set is ready on port 37017.");
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client.close();
}
