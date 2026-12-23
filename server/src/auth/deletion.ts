import type { Connection } from "mongoose";

const ownedCollections = [
  "passwordResetTokens",
  "refreshTokens",
  "authSessions",
  "idempotencyReceipts",
  "achievements",
  "goals",
  "trainingPlans",
  "templates",
  "workouts",
  "userFavorites",
  "exercises",
];

export async function purgeDeletedAccounts(connection: Connection) {
  const database = connection.db;
  if (!database) throw new Error("Account cleanup requires an open database.");
  const users = database.collection("users");
  const owners = await users
    .find(
      { state: "deleting" },
      {
        projection: { _id: 1 },
        sort: { deletingAt: 1, _id: 1 },
        limit: 20,
      },
    )
    .toArray();
  for (const { _id: ownerId } of owners) {
    let remaining = false;
    for (const name of ownedCollections) {
      const records = database.collection(name);
      const rows = await records
        .find({ ownerId }, { projection: { _id: 1 }, limit: 201 })
        .toArray();
      const ids = rows.slice(0, 200).map(({ _id }) => _id);
      if (ids.length) await records.deleteMany({ ownerId, _id: { $in: ids } });
      if (rows.length > ids.length) remaining = true;
    }
    if (!remaining) await users.deleteOne({ _id: ownerId, state: "deleting" });
  }
}
