import { randomUUID } from "node:crypto";
import path from "node:path";
import type { HealthResponse } from "@repmetrics/shared";
import express from "express";
import type { ErrorRequestHandler } from "express";
import type { Connection } from "mongoose";
import { createAdminContentRoutes } from "./admin/content.ts";
import { createAnalyticsRoutes } from "./analytics/routes.ts";
import type { AnalyticsService } from "./analytics/service.ts";
import { createYogaAnalyticsRoutes } from "./analytics/yoga.ts";
import type { YogaAnalyticsService } from "./analytics/yoga.ts";
import { createAuthRoutes } from "./auth/routes.ts";
import type { AuthRouteOptions } from "./auth/routes.ts";
import { createExerciseRoutes } from "./exercises/routes.ts";
import type { ExerciseService } from "./exercises/service.ts";
import { ApiError, sendError } from "./http-error.ts";
import { browserHeaders, checkApiOrigin } from "./http-policy.ts";
import { createFavoriteRoutes } from "./learning/favorites.ts";
import type { FavoriteService } from "./learning/favorites.ts";
import type { Logger } from "./logger.ts";
import { createPlanningRoutes } from "./planning/routes.ts";
import type { PlanningService } from "./planning/service.ts";
import { createPlanRoutes } from "./plans/service.ts";
import type { PlanService } from "./plans/service.ts";
import { createWorkoutRoutes } from "./workouts/routes.ts";
import type { WorkoutService } from "./workouts/service.ts";
import { createYogaRoutes } from "./yoga/service.ts";
import type { YogaService } from "./yoga/service.ts";

interface AppOptions {
  checkReadiness: () => Promise<boolean>;
  logger: Logger;
  clientDirectory?: string;
  authentication?: AuthRouteOptions;
  database?: Connection;
  exercises?: ExerciseService;
  favorites?: FavoriteService;
  yoga?: YogaService;
  yogaAnalytics?: YogaAnalyticsService;
  plans?: PlanService;
  workouts?: WorkoutService;
  analytics?: AnalyticsService;
  planning?: PlanningService;
  production?: boolean;
  trustedProxyCidrs?: string[];
}

const healthy = { data: { status: "ok" } } satisfies HealthResponse;

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- Express identifies error handlers by their four arguments.
const errorHandler: ErrorRequestHandler = (error: unknown, _request, response, _next) => {
  if (response.headersSent) {
    response.destroy();
    return;
  }

  if (error instanceof ApiError) {
    sendError(response, error.status, error.code, error.message, error.fieldErrors);
    return;
  }

  if (error instanceof URIError) {
    sendError(response, 400, "BAD_REQUEST", "The request URL is invalid.");
    return;
  }

  if (error && typeof error === "object" && "type" in error) {
    switch (error.type) {
      case "entity.parse.failed":
        sendError(response, 400, "BAD_REQUEST", "The request body contains invalid JSON.");
        return;
      case "entity.too.large":
        sendError(response, 413, "PAYLOAD_TOO_LARGE", "The request body is too large.");
        return;
      case "encoding.unsupported":
      case "charset.unsupported":
        sendError(response, 415, "UNSUPPORTED_MEDIA_TYPE", "The request encoding is unsupported.");
        return;
    }
  }

  sendError(response, 500, "INTERNAL_ERROR", "An unexpected error occurred.");
};

export function createApp({
  checkReadiness,
  logger,
  clientDirectory,
  authentication,
  database,
  exercises,
  favorites,
  yoga,
  yogaAnalytics,
  plans,
  workouts,
  analytics,
  planning,
  production = false,
  trustedProxyCidrs = [],
}: AppOptions) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", trustedProxyCidrs.length ? trustedProxyCidrs : false);
  app.use((request, response, next) => {
    const requestId = randomUUID();
    const startedAt = performance.now();
    response.setHeader("X-Request-Id", requestId);
    function recordRequest(event: "http_request" | "http_request_aborted") {
      const route = request.route?.path;
      logger.info({
        event,
        requestId,
        method: request.method,
        route: typeof route === "string" ? `${request.baseUrl}${route}` : "unmatched",
        status: response.statusCode,
        durationMs: Math.round(performance.now() - startedAt),
      });
    }
    response.once("finish", () => recordRequest("http_request"));
    response.once("close", () => {
      if (!response.writableFinished) recordRequest("http_request_aborted");
    });
    next();
  });
  app.use(browserHeaders(production));

  app.use("/api", (_request, response, next) => {
    response.setHeader("Cache-Control", "no-store");
    next();
  });
  const api = express.Router();
  api.use(checkApiOrigin(authentication?.origin));
  const parseJson = express.json({ limit: "64kb", inflate: false });
  const parseWorkoutJson = express.json({ limit: "96kb", inflate: false });
  api.use((request, response, next) => {
    const parser =
      request.method === "PATCH" && /^\/workouts\/[^/]+\/?$/i.test(request.path)
        ? parseWorkoutJson
        : parseJson;
    parser(request, response, next);
  });
  api.get("/health", (_request, response) => response.json(healthy));
  api.get("/health/ready", async (_request, response) => {
    if (await checkReadiness()) {
      response.json(healthy);
    } else {
      sendError(response, 503, "SERVICE_UNAVAILABLE", "The database is unavailable.");
    }
  });
  api.use(createAuthRoutes(authentication));
  api.use(createExerciseRoutes(exercises, authentication?.service));
  api.use(createFavoriteRoutes(favorites, authentication?.service));
  api.use(createYogaRoutes(yoga, exercises, authentication?.service));
  api.use(createPlanRoutes(plans, authentication?.service));
  api.use(createWorkoutRoutes(workouts, authentication?.service));
  api.use(createYogaAnalyticsRoutes(yogaAnalytics, authentication?.service));
  api.use(createAnalyticsRoutes(analytics, authentication?.service));
  api.use(createAdminContentRoutes(database, authentication?.service));
  api.use(createPlanningRoutes(planning, authentication?.service));

  app.use("/api/v1", api);
  app.use("/api", (_request, response) => {
    sendError(response, 404, "NOT_FOUND", "The requested endpoint was not found.");
  });

  if (clientDirectory) {
    app.use(express.static(clientDirectory));
    app.get("/{*path}", (request, response, next) => {
      if (path.extname(request.path) || !request.accepts("html")) {
        next();
        return;
      }
      response.sendFile("index.html", { root: clientDirectory });
    });
  }

  app.use((_request, response) => {
    sendError(response, 404, "NOT_FOUND", "The requested resource was not found.");
  });
  app.use(errorHandler);
  return app;
}
