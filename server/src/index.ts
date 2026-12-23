import { once } from "node:events";
import { access } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { createAnalyticsService } from "./analytics/service.ts";
import { createYogaAnalyticsService } from "./analytics/yoga.ts";
import { createApp } from "./app.ts";
import { purgeDeletedAccounts } from "./auth/deletion.ts";
import { resendRecovery } from "./auth/recovery.ts";
import type { AuthRouteOptions } from "./auth/routes.ts";
import { createAuthService } from "./auth/service.ts";
import { isDatabaseReady, openDatabase } from "./database.ts";
import { readEnvironment } from "./env.ts";
import { createExerciseService } from "./exercises/service.ts";
import type { ExerciseService } from "./exercises/service.ts";
import { createFavoriteService } from "./learning/favorites.ts";
import type { FavoriteService } from "./learning/favorites.ts";
import { logger } from "./logger.ts";
import { createPlanningService } from "./planning/service.ts";
import type { PlanningService } from "./planning/service.ts";
import { createPlanService } from "./plans/service.ts";
import type { PlanService } from "./plans/service.ts";
import { createWorkoutService } from "./workouts/service.ts";
import type { WorkoutService } from "./workouts/service.ts";
import { createYogaService } from "./yoga/service.ts";
import type { YogaService } from "./yoga/service.ts";

async function main() {
  let environment: ReturnType<typeof readEnvironment>;
  try {
    environment = readEnvironment(process.env);
  } catch (error) {
    logger.error({
      event: "invalid_environment",
      message: error instanceof Error ? error.message : "Invalid environment",
    });
    process.exitCode = 1;
    return;
  }

  let clientDirectory: string | undefined;
  if (process.argv.includes("--serve-client")) {
    const clientBuild = new URL("../../client/dist/", import.meta.url);
    try {
      await access(new URL("index.html", clientBuild));
    } catch {
      logger.error({ event: "client_build_missing" });
      process.exitCode = 1;
      return;
    }
    clientDirectory = fileURLToPath(clientBuild);
  }

  const database = await openDatabase(environment.MONGODB_URI).catch(() => {
    logger.error({ event: "database_connection_failed" });
    return null;
  });
  if (environment.MONGODB_URI && !database) {
    process.exitCode = 1;
    return;
  }

  database?.on("error", () => logger.error({ event: "database_connection_error" }));
  let authentication: AuthRouteOptions | undefined;
  let exercises: ExerciseService | undefined;
  let favorites: FavoriteService | undefined;
  let yoga: YogaService | undefined;
  let plans: PlanService | undefined;
  let workouts: WorkoutService | undefined;
  if (database && environment.APP_ORIGIN && environment.AUTH_JWT_SECRET) {
    try {
      const recovery =
        environment.RESEND_API_KEY && environment.RECOVERY_FROM_EMAIL
          ? resendRecovery(
              environment.APP_ORIGIN,
              environment.RESEND_API_KEY,
              environment.RECOVERY_FROM_EMAIL,
            )
          : undefined;
      authentication = {
        origin: environment.APP_ORIGIN,
        service: await createAuthService(
          database,
          Buffer.from(environment.AUTH_JWT_SECRET, "base64url"),
          recovery,
        ),
      };
    } catch {
      logger.error({ event: "authentication_initialization_failed" });
      await database.close();
      process.exitCode = 1;
      return;
    }
  }
  if (database && authentication) {
    try {
      exercises = await createExerciseService(database);
    } catch {
      logger.error({ event: "exercise_library_initialization_failed" });
      await database.close();
      process.exitCode = 1;
      return;
    }
  }
  if (database && exercises) {
    try {
      favorites = await createFavoriteService(database);
      yoga = await createYogaService(database);
      plans = await createPlanService(database);
    } catch {
      logger.error({ event: "favorites_initialization_failed" });
      await database.close();
      process.exitCode = 1;
      return;
    }
  }
  if (database && exercises) {
    try {
      workouts = await createWorkoutService(database);
    } catch {
      logger.error({ event: "workout_initialization_failed" });
      await database.close();
      process.exitCode = 1;
      return;
    }
  }
  let planning: PlanningService | undefined;
  if (database && workouts) {
    try {
      planning = await createPlanningService(database, workouts);
    } catch {
      logger.error({ event: "planning_initialization_failed" });
      await database.close();
      process.exitCode = 1;
      return;
    }
  }
  const server = createServer(
    { headersTimeout: 10_000, requestTimeout: 30_000, connectionsCheckingInterval: 1_000 },
    createApp({
      checkReadiness: () => isDatabaseReady(database),
      logger,
      production: environment.production,
      trustedProxyCidrs: environment.TRUSTED_PROXY_CIDRS,
      ...(clientDirectory ? { clientDirectory } : {}),
      ...(authentication ? { authentication } : {}),
      ...(database ? { database } : {}),
      ...(exercises ? { exercises } : {}),
      ...(favorites ? { favorites } : {}),
      ...(yoga ? { yoga } : {}),
      ...(plans ? { plans } : {}),
      ...(workouts ? { workouts } : {}),
      ...(database && workouts
        ? {
            analytics: createAnalyticsService(database),
            yogaAnalytics: createYogaAnalyticsService(database),
          }
        : {}),
      ...(planning ? { planning } : {}),
    }),
  );

  try {
    const listening = once(server, "listening");
    server.listen(environment.API_PORT, environment.API_HOST);
    await listening;
  } catch {
    logger.error({ event: "http_listen_failed", port: environment.API_PORT });
    await database?.close();
    process.exitCode = 1;
    return;
  }

  logger.info({ event: "http_listening", host: environment.API_HOST, port: environment.API_PORT });

  let cleanup: Promise<void> | undefined;
  function clean() {
    if (!database || cleanup) return;
    cleanup = purgeDeletedAccounts(database)
      .catch(() => logger.error({ event: "account_purge_failed" }))
      .finally(() => {
        cleanup = undefined;
      });
  }
  const cleanupTimer = authentication ? setInterval(clean, 5_000).unref() : undefined;
  if (authentication) clean();

  function stop() {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    clearInterval(cleanupTimer);
    const deadline = setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      try {
        await cleanup;
        await database?.close();
      } catch {
        logger.error({ event: "database_shutdown_failed" });
        process.exitCode = 1;
      } finally {
        clearTimeout(deadline);
      }
    });
  }

  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

void main().catch(() => {
  logger.error({ event: "startup_failed" });
  process.exitCode = 1;
});
