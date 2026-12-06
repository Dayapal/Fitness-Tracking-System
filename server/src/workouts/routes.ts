import { objectIdSchema } from "@repmetrics/shared";
import {
  exercisePerformanceQuerySchema,
  workoutCompleteSchema,
  workoutCreateSchema,
  workoutHistoryQuerySchema,
  workoutPatchSchema,
} from "@repmetrics/shared/workouts";
import { Router } from "express";
import { requireUser } from "../auth/access.ts";
import type { AuthService } from "../auth/service.ts";
import { ApiError } from "../http-error.ts";
import { idempotencyKey, matchRevision, readJson, validateInput } from "../http-input.ts";
import type { WorkoutService } from "./service.ts";

export function createWorkoutRoutes(
  workouts: WorkoutService | undefined,
  auth: AuthService | undefined,
) {
  const router = Router();
  const account = requireUser(auth);
  function service() {
    if (!workouts)
      throw new ApiError(503, "WORKOUTS_UNAVAILABLE", "Workout tracking is unavailable.");
    return workouts;
  }

  router.get("/workouts", account, async (request, response) => {
    const user = response.locals.user;
    response.json(
      await service().history(
        user.id,
        user.preferences.timezone,
        validateInput(request.query, workoutHistoryQuerySchema),
      ),
    );
  });
  router.get("/workouts/active", account, async (_request, response) => {
    response.json({ data: await service().active(response.locals.user.id) });
  });
  router.post("/workouts", account, async (request, response) => {
    const workout = await service().create(
      response.locals.user.id,
      idempotencyKey(request),
      readJson(request, workoutCreateSchema),
    );
    response.location(`/api/v1/workouts/${workout.id}`).status(201).json({ data: workout });
  });
  router.get("/workouts/:workoutId", account, async (request, response) => {
    const id = validateInput(request.params.workoutId, objectIdSchema);
    response.json({ data: await service().get(response.locals.user.id, id) });
  });
  router.patch("/workouts/:workoutId", account, async (request, response) => {
    const id = validateInput(request.params.workoutId, objectIdSchema);
    response.json({
      data: await service().update(
        response.locals.user.id,
        id,
        readJson(request, workoutPatchSchema),
      ),
    });
  });
  router.post("/workouts/:workoutId/complete", account, async (request, response) => {
    const id = validateInput(request.params.workoutId, objectIdSchema);
    const { revision } = readJson(request, workoutCompleteSchema);
    response.json({
      data: await service().complete(
        response.locals.user.id,
        id,
        idempotencyKey(request),
        revision,
      ),
    });
  });
  router.post("/workouts/:workoutId/duplicate", account, async (request, response) => {
    const id = validateInput(request.params.workoutId, objectIdSchema);
    const workout = await service().duplicate(response.locals.user.id, id, idempotencyKey(request));
    response.location(`/api/v1/workouts/${workout.id}`).status(201).json({ data: workout });
  });
  router.delete("/workouts/:workoutId", account, async (request, response) => {
    const revision = matchRevision(request, "workout");
    await service().remove(
      response.locals.user.id,
      validateInput(request.params.workoutId, objectIdSchema),
      revision,
    );
    response.status(204).end();
  });
  router.get("/exercises/:exerciseId/performance", account, async (request, response) => {
    const id = validateInput(request.params.exerciseId, objectIdSchema);
    response.json(
      await service().performance(
        response.locals.user.id,
        id,
        validateInput(request.query, exercisePerformanceQuerySchema),
      ),
    );
  });
  return router;
}
