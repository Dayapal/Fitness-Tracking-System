import { Types } from "mongoose";
import type { ClientSession, Connection } from "mongoose";
import { unauthorized } from "./errors.ts";

export async function requireOwnerWrite(
  connection: Connection,
  ownerId: string | Types.ObjectId,
  session: ClientSession,
) {
  const result = await connection
    .collection("users")
    .updateOne(
      { _id: new Types.ObjectId(ownerId), state: "active" },
      { $inc: { writeRevision: 1 } },
      { session },
    );
  if (!result.matchedCount) throw unauthorized();
}

export async function incrementEvidence(
  connection: Connection,
  ownerId: string,
  session: ClientSession,
) {
  const result = await connection
    .collection("users")
    .updateOne(
      { _id: new Types.ObjectId(ownerId), state: "active" },
      { $inc: { evidenceRevision: 1 } },
      { session },
    );
  if (!result.matchedCount) throw unauthorized();
}
