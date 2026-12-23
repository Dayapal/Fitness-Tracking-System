import {
  objectIdSchema,
  planCategories,
  userPlanCreateSchema,
  userPlanPatchSchema,
  weekDays,
} from "@repmetrics/shared";
import type { UserPlan, UserPlanPatch } from "@repmetrics/shared";
import { Router } from "express";
import { Schema, Types } from "mongoose";
import type { Connection, InferSchemaType } from "mongoose";
import { z } from "zod";
import { requireUser } from "../auth/access.ts";
import { requireOwnerWrite } from "../auth/evidence.ts";
import type { AuthService } from "../auth/service.ts";
import { ApiError } from "../http-error.ts";
import { readJson, validateInput } from "../http-input.ts";
import { starterPlansCatalog } from "./catalog.ts";

const itemSchema = new Schema(
  {
    day: { type: String, enum: weekDays, required: true },
    title: { type: String, required: true, maxlength: 100 },
    exerciseKeys: { type: [String], default: undefined },
    routineKey: { type: String, maxlength: 100 },
    notes: { type: String, maxlength: 300 },
    completed: { type: Boolean, default: false },
  } as const,
  { _id: false },
);

const planSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    sourcePlanKey: { type: String, maxlength: 100 },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    category: { type: String, enum: planCategories, required: true },
    difficulty: { type: String, enum: ["beginner", "intermediate", "advanced"], required: true },
    equipmentSummary: { type: String, required: true, maxlength: 160 },
    description: { type: String, default: "", maxlength: 400 },
    schedule: { type: [itemSchema], required: true },
  } as const,
  { collection: "trainingPlans", timestamps: true },
);
planSchema.index({ ownerId: 1, updatedAt: -1, _id: -1 });

type PlanRecord = InferSchemaType<typeof planSchema> & { _id: Types.ObjectId };

function serializePlan(record: PlanRecord): UserPlan {
  const schedule = record.schedule.map((item) => ({
    day: item.day,
    title: item.title,
    ...(item.exerciseKeys?.length ? { exerciseKeys: [...item.exerciseKeys] } : {}),
    ...(item.routineKey ? { routineKey: item.routineKey } : {}),
    ...(item.notes ? { notes: item.notes } : {}),
    completed: Boolean(item.completed),
  }));
  return {
    id: record._id.toHexString(),
    ...(record.sourcePlanKey ? { sourcePlanKey: record.sourcePlanKey } : {}),
    name: record.name,
    category: record.category,
    difficulty: record.difficulty,
    equipmentSummary: record.equipmentSummary,
    description: record.description ?? "",
    schedule,
    completedDays: schedule.filter((item) => item.completed).length,
    updatedAt: record.updatedAt.toISOString(),
  };
}

const starterFilterSchema = z.strictObject({ category: z.enum(planCategories).optional() });

function planMissing() {
  return new ApiError(404, "PLAN_NOT_FOUND", "This training plan could not be found.");
}

export async function createPlanService(connection: Connection) {
  const Plan = connection.model("TrainingPlan", planSchema);
  await Plan.createCollection();
  await Plan.createIndexes();

  async function list(ownerId: string): Promise<UserPlan[]> {
    const rows = (await Plan.find({ ownerId: new Types.ObjectId(ownerId) })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(100)
      .lean()) as PlanRecord[];
    return rows.map(serializePlan);
  }

  async function get(ownerId: string, id: string): Promise<UserPlan> {
    const row = (await Plan.findOne({
      _id: id,
      ownerId: new Types.ObjectId(ownerId),
    }).lean()) as PlanRecord | null;
    if (!row) throw planMissing();
    return serializePlan(row);
  }

  async function copyStarter(ownerId: string, starterKey: string, customName?: string) {
    const starter = starterPlansCatalog.find((item) => item.planKey === starterKey);
    if (!starter) throw new ApiError(404, "STARTER_NOT_FOUND", "Starter plan not found.");
    return connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const created = await new Plan({
        ownerId: new Types.ObjectId(ownerId),
        sourcePlanKey: starter.planKey,
        name: customName ?? starter.name,
        category: starter.category,
        difficulty: starter.difficulty,
        equipmentSummary: starter.equipmentSummary,
        description: starter.description,
        schedule: starter.schedule.map((item) => ({ ...item, completed: false })),
      }).save({ session });
      return serializePlan(created);
    });
  }

  async function update(ownerId: string, id: string, patch: UserPlanPatch): Promise<UserPlan> {
    return connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const updated = (await Plan.findOneAndUpdate(
        { _id: id, ownerId: new Types.ObjectId(ownerId) },
        {
          $set: {
            ...(patch.name !== undefined ? { name: patch.name } : {}),
            ...(patch.description !== undefined ? { description: patch.description } : {}),
            ...(patch.schedule !== undefined ? { schedule: patch.schedule } : {}),
          },
        },
        { session, returnDocument: "after", runValidators: true },
      ).lean()) as PlanRecord | null;
      if (!updated) throw planMissing();
      return serializePlan(updated);
    });
  }

  async function remove(ownerId: string, id: string) {
    await connection.transaction(async (session) => {
      await requireOwnerWrite(connection, ownerId, session);
      const result = await Plan.deleteOne(
        { _id: id, ownerId: new Types.ObjectId(ownerId) },
        { session },
      );
      if (result.deletedCount === 0) throw planMissing();
    });
  }

  return { list, get, copyStarter, update, remove };
}

export type PlanService = Awaited<ReturnType<typeof createPlanService>>;

export function createPlanRoutes(plans: PlanService | undefined, auth: AuthService | undefined) {
  const router = Router();
  const requireAccount = requireUser(auth);

  function service() {
    if (!plans) throw new ApiError(503, "PLANS_UNAVAILABLE", "Training plans are unavailable.");
    return plans;
  }

  router.get("/plans/starters", requireAccount, (request, response) => {
    const { category } = validateInput(request.query, starterFilterSchema);
    const data = category
      ? starterPlansCatalog.filter((item) => item.category === category)
      : starterPlansCatalog;
    response.json({ data });
  });

  router.get("/plans", requireAccount, async (_request, response) => {
    response.json({ data: await service().list(response.locals.user.id) });
  });

  router.post("/plans", requireAccount, async (request, response) => {
    const input = readJson(request, userPlanCreateSchema);
    const created = await service().copyStarter(
      response.locals.user.id,
      input.starterKey,
      input.name,
    );
    response.status(201).json({ data: created });
  });

  router.get("/plans/:planId", requireAccount, async (request, response) => {
    const planId = validateInput(request.params.planId, objectIdSchema);
    response.json({ data: await service().get(response.locals.user.id, planId) });
  });

  router.patch("/plans/:planId", requireAccount, async (request, response) => {
    const planId = validateInput(request.params.planId, objectIdSchema);
    const patch = readJson(request, userPlanPatchSchema);
    response.json({ data: await service().update(response.locals.user.id, planId, patch) });
  });

  router.delete("/plans/:planId", requireAccount, async (request, response) => {
    const planId = validateInput(request.params.planId, objectIdSchema);
    await service().remove(response.locals.user.id, planId);
    response.status(204).end();
  });

  return router;
}
