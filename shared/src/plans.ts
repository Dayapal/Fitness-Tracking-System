import { z } from "zod";
import { objectIdSchema, timezoneSchema } from "./auth.ts";
import { exerciseDifficulties } from "./exercises.ts";

export const planCategories = ["home", "gym", "yoga"] as const;
export const weekDays = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

export const planItemSchema = z.strictObject({
  day: z.enum(weekDays),
  title: z.string().trim().min(2).max(100),
  exerciseKeys: z.array(z.string().trim().min(2).max(100)).max(20).optional(),
  routineKey: z.string().trim().min(2).max(100).optional(),
  notes: z.string().trim().max(300).optional(),
  completed: z.boolean().optional(),
});

export const starterPlanSchema = z.strictObject({
  planKey: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(2).max(100),
  category: z.enum(planCategories),
  difficulty: z.enum(exerciseDifficulties),
  daysPerWeek: z.int().min(1).max(7),
  equipmentSummary: z.string().trim().min(2).max(160),
  description: z.string().trim().min(4).max(400),
  schedule: z.array(planItemSchema).min(1).max(14),
});

export const userPlanCreateSchema = z.strictObject({
  starterKey: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().trim().min(2).max(100).optional(),
});

export const userPlanPatchSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(400).optional(),
    schedule: z.array(planItemSchema).min(1).max(14).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "Choose a field to update.");

export const userPlanSchema = z.strictObject({
  id: objectIdSchema,
  sourcePlanKey: z.string().optional(),
  name: z.string().trim().min(2).max(100),
  category: z.enum(planCategories),
  difficulty: z.enum(exerciseDifficulties),
  equipmentSummary: z.string().trim().min(2).max(160),
  description: z.string().trim().max(400),
  schedule: z.array(planItemSchema),
  completedDays: z.int().min(0),
  updatedAt: z.iso.datetime(),
});

export const starterPlansResponseSchema = z.strictObject({ data: z.array(starterPlanSchema) });
export const userPlansResponseSchema = z.strictObject({ data: z.array(userPlanSchema) });
export const userPlanResponseSchema = z.strictObject({ data: userPlanSchema });

export const yogaAnalyticsQuerySchema = z.strictObject({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  timezone: timezoneSchema.optional(),
});

export const yogaAnalyticsSchema = z.strictObject({
  range: z.strictObject({
    from: z.iso.date(),
    to: z.iso.date(),
    timezone: timezoneSchema,
  }),
  sessions: z.int().min(0),
  totalHoldSeconds: z.int().min(0),
  posesPracticed: z.int().min(0),
  activeDays: z.int().min(0),
  totalDays: z.int().min(1),
  consistencyPercent: z.number().min(0).max(100),
  recentSessions: z.array(
    z.strictObject({
      workoutId: objectIdSchema,
      title: z.string(),
      workoutType: z.string(),
      completedAt: z.iso.datetime(),
      durationSeconds: z.int().min(0),
      holdSeconds: z.int().min(0),
      poseCount: z.int().min(0),
    }),
  ),
});

export const yogaAnalyticsResponseSchema = z.strictObject({ data: yogaAnalyticsSchema });

export type PlanCategory = (typeof planCategories)[number];
export type WeekDay = (typeof weekDays)[number];
export type PlanItem = z.infer<typeof planItemSchema>;
export type StarterPlan = z.infer<typeof starterPlanSchema>;
export type UserPlan = z.infer<typeof userPlanSchema>;
export type UserPlanPatch = z.infer<typeof userPlanPatchSchema>;
export type YogaAnalytics = z.infer<typeof yogaAnalyticsSchema>;
