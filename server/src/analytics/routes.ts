import {
  analyticsRangeQuerySchema,
  musclesQuerySchema,
  overviewQuerySchema,
  recordsQuerySchema,
  recordsTimelineQuerySchema,
  strengthQuerySchema,
} from "@repmetrics/shared/analytics";
import { Router } from "express";
import { requireUser } from "../auth/access.ts";
import type { AuthService } from "../auth/service.ts";
import { ApiError } from "../http-error.ts";
import { validateInput } from "../http-input.ts";
import type { AnalyticsService } from "./service.ts";

export function createAnalyticsRoutes(
  analytics: AnalyticsService | undefined,
  auth: AuthService | undefined,
) {
  const router = Router();
  const account = requireUser(auth);
  function service() {
    if (!analytics) throw new ApiError(503, "ANALYTICS_UNAVAILABLE", "Analytics are unavailable.");
    return analytics;
  }
  router.get("/analytics/overview", account, async (request, response) => {
    const { id, preferences } = response.locals.user;
    response.json({
      data: await service().overview(
        id,
        preferences.timezone,
        validateInput(request.query, overviewQuerySchema),
      ),
    });
  });
  router.get("/analytics/activity", account, async (request, response) => {
    const { id, preferences } = response.locals.user;
    response.json({
      data: await service().activity(
        id,
        preferences.timezone,
        validateInput(request.query, analyticsRangeQuerySchema),
      ),
    });
  });
  router.get("/analytics/strength", account, async (request, response) => {
    const { id, preferences } = response.locals.user;
    response.json({
      data: await service().strength(
        id,
        preferences.timezone,
        validateInput(request.query, strengthQuerySchema),
      ),
    });
  });
  router.get("/analytics/muscles", account, async (request, response) => {
    const { id, preferences } = response.locals.user;
    response.json({
      data: await service().muscleTrends(
        id,
        preferences.timezone,
        validateInput(request.query, musclesQuerySchema),
      ),
    });
  });
  router.get("/records", account, async (request, response) => {
    response.json(
      await service().records(
        response.locals.user.id,
        validateInput(request.query, recordsQuerySchema),
      ),
    );
  });
  router.get("/records/timeline", account, async (request, response) => {
    const { id, preferences } = response.locals.user;
    response.json(
      await service().recordTimeline(
        id,
        preferences.timezone,
        validateInput(request.query, recordsTimelineQuerySchema),
      ),
    );
  });
  return router;
}
