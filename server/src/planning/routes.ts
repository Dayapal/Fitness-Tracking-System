import { objectIdSchema } from "@repmetrics/shared";
import {
  achievementsQuerySchema,
  goalInputSchema,
  goalPatchSchema,
  goalsQuerySchema,
  templateCreateSchema,
  templatePatchSchema,
  templatesQuerySchema,
} from "@repmetrics/shared/planning";
import { Router } from "express";
import { requireUser } from "../auth/access.ts";
import type { AuthService } from "../auth/service.ts";
import { ApiError } from "../http-error.ts";
import { idempotencyKey, matchRevision, readJson, validateInput } from "../http-input.ts";
import type { PlanningService } from "./service.ts";

export function createPlanningRoutes(
  planning: PlanningService | undefined,
  auth: AuthService | undefined,
) {
  const router = Router();
  const account = requireUser(auth);
  const id = (value: unknown) => validateInput(value, objectIdSchema);
  function service() {
    if (!planning)
      throw new ApiError(
        503,
        "PLANNING_UNAVAILABLE",
        "Templates, goals, and achievements are unavailable.",
      );
    return planning;
  }
  router.get("/templates", account, async (request, response) => {
    response.json(
      await service().templates.list(
        response.locals.user.id,
        validateInput(request.query, templatesQuerySchema),
      ),
    );
  });
  router.get("/templates/starters", account, async (_request, response) => {
    response.json({ data: await service().templates.starters() });
  });
  router.post("/templates", account, async (request, response) => {
    const data = await service().templates.create(
      response.locals.user.id,
      readJson(request, templateCreateSchema),
    );
    response.location(`/api/v1/templates/${data.id}`).status(201).json({ data });
  });
  router.get("/templates/:templateId", account, async (request, response) => {
    response.json({
      data: await service().templates.get(response.locals.user.id, id(request.params.templateId)),
    });
  });
  router.patch("/templates/:templateId", account, async (request, response) => {
    response.json({
      data: await service().templates.update(
        response.locals.user.id,
        id(request.params.templateId),
        readJson(request, templatePatchSchema),
      ),
    });
  });
  router.delete("/templates/:templateId", account, async (request, response) => {
    await service().templates.remove(
      response.locals.user.id,
      id(request.params.templateId),
      matchRevision(request, "template"),
    );
    response.status(204).end();
  });
  router.post("/templates/:templateId/start", account, async (request, response) => {
    const data = await service().templates.start(
      response.locals.user.id,
      id(request.params.templateId),
      idempotencyKey(request),
    );
    response.location(`/api/v1/workouts/${data.id}`).status(201).json({ data });
  });
  router.get("/goals", account, async (request, response) => {
    response.json(
      await service().goals.list(
        response.locals.user.id,
        validateInput(request.query, goalsQuerySchema),
      ),
    );
  });
  router.get("/goals/:goalId", account, async (request, response) => {
    response.json({
      data: await service().goals.get(response.locals.user.id, id(request.params.goalId)),
    });
  });
  router.post("/goals", account, async (request, response) => {
    const { id: ownerId, preferences } = response.locals.user;
    const data = await service().goals.create(
      ownerId,
      preferences.timezone,
      readJson(request, goalInputSchema),
    );
    response.location(`/api/v1/goals/${data.id}`).status(201).json({ data });
  });
  router.patch("/goals/:goalId", account, async (request, response) => {
    response.json({
      data: await service().goals.update(
        response.locals.user.id,
        id(request.params.goalId),
        readJson(request, goalPatchSchema),
      ),
    });
  });
  router.delete("/goals/:goalId", account, async (request, response) => {
    await service().goals.remove(response.locals.user.id, id(request.params.goalId));
    response.status(204).end();
  });
  router.get("/achievements", account, async (request, response) => {
    response.json(
      await service().awards.list(
        response.locals.user.id,
        validateInput(request.query, achievementsQuerySchema),
      ),
    );
  });
  return router;
}
