import type { Connection } from "mongoose";
import type { WorkoutService } from "../workouts/service.ts";
import { createAwards } from "./awards.ts";
import { createGoals } from "./goals.ts";
import { initializePlanningModels } from "./models.ts";
import { createTemplates } from "./templates.ts";

export async function createPlanningService(
  connection: Connection,
  workouts: WorkoutService,
  now = () => new Date(),
) {
  const models = await initializePlanningModels(connection);
  return {
    templates: createTemplates(connection, models, workouts),
    goals: createGoals(connection, models, now),
    awards: createAwards(connection, models),
  };
}
export type PlanningService = Awaited<ReturnType<typeof createPlanningService>>;
