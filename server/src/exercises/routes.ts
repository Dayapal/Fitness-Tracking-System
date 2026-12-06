import {
  exerciseInputSchema,
  exercisePatchSchema,
  exerciseQuerySchema,
  objectIdSchema,
} from "@repmetrics/shared";
import { Router } from "express";
import { requireUser } from "../auth/access.ts";
import type { AuthService } from "../auth/service.ts";
import { ApiError } from "../http-error.ts";
import { readJson, validateInput } from "../http-input.ts";
import type { ExerciseService } from "./service.ts";

export function createExerciseRoutes(
  exercises: ExerciseService | undefined,
  auth: AuthService | undefined,
) {
  const router = Router();
  const requireAccount = requireUser(auth);
  function service() {
    if (!exercises)
      throw new ApiError(
        503,
        "EXERCISE_LIBRARY_UNAVAILABLE",
        "The exercise library is unavailable.",
      );
    return exercises;
  }

  router.get("/exercises", requireAccount, async (request, response) => {
    const query = validateInput(request.query, exerciseQuerySchema);
    response.json(await service().list(response.locals.user.id, query));
  });

  router.post("/exercises", requireAccount, async (request, response) => {
    const entry = await service().create(
      response.locals.user.id,
      readJson(request, exerciseInputSchema),
    );
    response.location(`/api/v1/exercises/${entry.id}`).status(201).json({ data: entry });
  });

  router.get("/exercises/:exerciseId", requireAccount, async (request, response) => {
    const id = validateInput(request.params.exerciseId, objectIdSchema);
    response.json({ data: await service().get(response.locals.user.id, id) });
  });

  router.patch("/exercises/:exerciseId", requireAccount, async (request, response) => {
    const id = validateInput(request.params.exerciseId, objectIdSchema);
    const entry = await service().update(
      response.locals.user.id,
      id,
      readJson(request, exercisePatchSchema),
    );
    response.json({ data: entry });
  });

  router.delete("/exercises/:exerciseId", requireAccount, async (request, response) => {
    const id = validateInput(request.params.exerciseId, objectIdSchema);
    await service().archive(response.locals.user.id, id);
    response.status(204).end();
  });

  return router;
}
