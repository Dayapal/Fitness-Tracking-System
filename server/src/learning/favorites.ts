import { createHash } from "node:crypto";
import { favoriteInputSchema, objectIdSchema } from "@repmetrics/shared";
import type { FavoriteListResponse } from "@repmetrics/shared";
import { Router } from "express";
import { Schema, Types } from "mongoose";
import type { Connection, InferSchemaType } from "mongoose";
import { z } from "zod";
import { requireUser } from "../auth/access.ts";
import { requireOwnerWrite } from "../auth/evidence.ts";
import type { AuthService } from "../auth/service.ts";
import { initializeExerciseModel } from "../exercises/model.ts";
import type { ExerciseRecord } from "../exercises/model.ts";
import { serializeExercise } from "../exercises/service.ts";
import { ApiError } from "../http-error.ts";
import { readJson, validateInput } from "../http-input.ts";

const favoriteSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    exerciseId: { type: Schema.Types.ObjectId, required: true },
    createdAt: { type: Date, required: true, default: () => new Date() },
  } as const,
  { collection: "userFavorites", versionKey: false },
);
favoriteSchema.index({ ownerId: 1, exerciseId: 1 }, { unique: true });
favoriteSchema.index({ ownerId: 1, createdAt: -1, _id: -1 });

type FavoriteRecord = InferSchemaType<typeof favoriteSchema> & { _id: Types.ObjectId };

const cursorSchema = z.strictObject({
  v: z.literal(1),
  at: z.iso.datetime(),
  id: objectIdSchema,
  scope: z.string().regex(/^[a-f0-9]{64}$/),
});

const listQuerySchema = z.strictObject({
  limit: z
    .string()
    .regex(/^\d{1,3}$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(100))
    .prefault("25"),
  cursor: z.string().max(1024).optional(),
});

function invalidCursor() {
  return new ApiError(400, "INVALID_CURSOR", "Start a new search to load saved exercises.");
}

function readCursor(cursor: string, scope: string) {
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) throw invalidCursor();
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw invalidCursor();
  }
  const result = cursorSchema.safeParse(parsed);
  if (!result.success || result.data.scope !== scope) throw invalidCursor();
  return result.data;
}

export async function createFavoriteService(connection: Connection) {
  const Favorite = connection.model("UserFavorite", favoriteSchema);
  await Favorite.createCollection();
  await Favorite.createIndexes();
  const Exercise = await initializeExerciseModel(connection);

  async function listIds(ownerId: string): Promise<string[]> {
    const owner = new Types.ObjectId(ownerId);
    const rows = await Favorite.find({ ownerId: owner }, { exerciseId: 1, _id: 0 })
      .sort({ createdAt: -1, _id: -1 })
      .limit(500)
      .maxTimeMS(3000)
      .lean();
    return rows.map((row) => row.exerciseId.toHexString());
  }

  async function list(
    ownerId: string,
    query: { limit: number; cursor?: string | undefined },
  ): Promise<FavoriteListResponse> {
    const owner = new Types.ObjectId(ownerId);
    const scope = createHash("sha256").update(JSON.stringify({ ownerId })).digest("hex");
    const filter: Record<string, unknown> = { ownerId: owner };
    if (query.cursor !== undefined) {
      const after = readCursor(query.cursor, scope);
      const afterDate = new Date(after.at);
      filter.$or = [
        { createdAt: { $lt: afterDate } },
        { createdAt: afterDate, _id: { $lt: new Types.ObjectId(after.id) } },
      ];
    }
    const rows = (await Favorite.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(query.limit + 1)
      .maxTimeMS(3000)
      .lean()) as FavoriteRecord[];
    const page = rows.slice(0, query.limit);
    const last = page.at(-1);
    const exerciseIds = page.map((row) => row.exerciseId);
    const exercises = exerciseIds.length
      ? ((await Exercise.find({
          _id: { $in: exerciseIds },
          archivedAt: null,
          ownerId: { $in: [null, owner] },
        })
          .maxTimeMS(3000)
          .lean()) as ExerciseRecord[])
      : [];
    const byId = new Map(
      exercises.map((item) => [item._id.toHexString(), serializeExercise(item)]),
    );
    const data = exerciseIds
      .map((id) => byId.get(id.toHexString()))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
    const nextCursor =
      rows.length > query.limit && last
        ? Buffer.from(
            JSON.stringify({
              v: 1,
              at: last.createdAt.toISOString(),
              id: last._id.toHexString(),
              scope,
            }),
          ).toString("base64url")
        : null;
    return {
      data,
      meta: { limit: query.limit, nextCursor, hasMore: nextCursor !== null },
    };
  }

  async function add(ownerId: string, exerciseId: string) {
    const owner = new Types.ObjectId(ownerId);
    const target = new Types.ObjectId(exerciseId);
    await connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const visible = await Exercise.exists({
        _id: target,
        archivedAt: null,
        ownerId: { $in: [null, owner] },
      }).session(session);
      if (!visible)
        throw new ApiError(404, "EXERCISE_NOT_FOUND", "This exercise could not be found.");
      await Favorite.updateOne(
        { ownerId: owner, exerciseId: target },
        { $setOnInsert: { ownerId: owner, exerciseId: target, createdAt: new Date() } },
        { upsert: true, session },
      );
    });
    return { exerciseId };
  }

  async function remove(ownerId: string, exerciseId: string) {
    const owner = new Types.ObjectId(ownerId);
    const target = new Types.ObjectId(exerciseId);
    await connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      await Favorite.deleteOne({ ownerId: owner, exerciseId: target }, { session });
    });
  }

  return { listIds, list, add, remove };
}

export type FavoriteService = Awaited<ReturnType<typeof createFavoriteService>>;

export function createFavoriteRoutes(
  favorites: FavoriteService | undefined,
  auth: AuthService | undefined,
) {
  const router = Router();
  const requireAccount = requireUser(auth);
  function service() {
    if (!favorites)
      throw new ApiError(503, "FAVORITES_UNAVAILABLE", "Saved exercises are unavailable.");
    return favorites;
  }

  router.get("/favorites/ids", requireAccount, async (_request, response) => {
    response.json({ data: await service().listIds(response.locals.user.id) });
  });

  router.get("/favorites", requireAccount, async (request, response) => {
    const query = validateInput(request.query, listQuerySchema);
    response.json(await service().list(response.locals.user.id, query));
  });

  router.post("/favorites", requireAccount, async (request, response) => {
    const { exerciseId } = readJson(request, favoriteInputSchema);
    const data = await service().add(response.locals.user.id, exerciseId);
    response.status(201).json({ data });
  });

  router.delete("/favorites/:exerciseId", requireAccount, async (request, response) => {
    const exerciseId = validateInput(request.params.exerciseId, objectIdSchema);
    await service().remove(response.locals.user.id, exerciseId);
    response.status(204).end();
  });

  return router;
}
