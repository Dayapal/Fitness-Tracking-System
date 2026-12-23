import { exerciseInputSchema, exercisePatchSchema, objectIdSchema } from "@repmetrics/shared";
import type { UserDto } from "@repmetrics/shared";
import { Router } from "express";
import type { RequestHandler } from "express";
import { Types } from "mongoose";
import type { Connection } from "mongoose";
import { unauthorized } from "../auth/service.ts";
import type { AuthService } from "../auth/service.ts";
import { initializeExerciseModel, normalizeExerciseName } from "../exercises/model.ts";
import { serializeExercise } from "../exercises/service.ts";
import { ApiError } from "../http-error.ts";
import { readJson, validateInput } from "../http-input.ts";

export function requireAdmin(
  connection: Connection | undefined,
  auth: AuthService | undefined,
): RequestHandler<Record<string, string>, unknown, unknown, unknown, { user: UserDto }> {
  return async (request, response, next) => {
    if (!auth) throw new ApiError(503, "AUTH_UNAVAILABLE", "Authentication is unavailable.");
    try {
      const access = /^Bearer ([A-Za-z0-9_.-]{1,2048})$/i.exec(
        request.get("Authorization") ?? "",
      )?.[1];
      if (!access) throw unauthorized();
      response.locals.user = await auth.currentUser(access);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401)
        response.setHeader("WWW-Authenticate", "Bearer");
      throw error;
    }
    if (!connection?.db) {
      throw new ApiError(503, "SERVICE_UNAVAILABLE", "The database is unavailable.");
    }
    const user = await connection.db
      .collection("users")
      .findOne(
        { _id: new Types.ObjectId(response.locals.user.id), state: "active" },
        { projection: { role: 1 } },
      );
    if (user?.role !== "admin") {
      throw new ApiError(403, "ADMIN_REQUIRED", "Administrator privileges are required.");
    }
    next();
  };
}

export function createAdminContentRoutes(
  connection: Connection | undefined,
  auth: AuthService | undefined,
) {
  const router = Router();
  const guard = requireAdmin(connection, auth);

  router.get("/admin/content/exercises", guard, async (_request, response) => {
    if (!connection) throw new ApiError(503, "SERVICE_UNAVAILABLE", "The database is unavailable.");
    const Exercise = await initializeExerciseModel(connection);
    const rows = await Exercise.find({ ownerId: null, archivedAt: null })
      .sort({ normalizedName: 1, _id: 1 })
      .limit(250)
      .lean();
    response.json({ data: rows.map(serializeExercise) });
  });

  router.post("/admin/content/exercises", guard, async (request, response) => {
    if (!connection) throw new ApiError(503, "SERVICE_UNAVAILABLE", "The database is unavailable.");
    const input = readJson(request, exerciseInputSchema);
    const Exercise = await initializeExerciseModel(connection);
    const slug =
      input.slug ??
      normalizeExerciseName(input.name)
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    const created = await new Exercise({
      ...input,
      ownerId: null,
      catalogKey: slug,
      slug,
      normalizedName: normalizeExerciseName(input.name),
      isPublished: input.isPublished ?? true,
    }).save();
    response.status(201).json({ data: serializeExercise(created) });
  });

  router.patch("/admin/content/exercises/:exerciseId", guard, async (request, response) => {
    if (!connection) throw new ApiError(503, "SERVICE_UNAVAILABLE", "The database is unavailable.");
    const id = validateInput(request.params.exerciseId, objectIdSchema);
    const patch = readJson(request, exercisePatchSchema);
    const Exercise = await initializeExerciseModel(connection);
    const record = await Exercise.findOne({ _id: id, ownerId: null, archivedAt: null });
    if (!record)
      throw new ApiError(404, "EXERCISE_NOT_FOUND", "Catalog exercise could not be found.");
    record.set({
      ...patch,
      ...(patch.name ? { normalizedName: normalizeExerciseName(patch.name) } : {}),
    });
    const saved = await record.save();
    response.json({ data: serializeExercise(saved) });
  });

  return router;
}
