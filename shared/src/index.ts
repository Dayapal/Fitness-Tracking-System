import { z } from "zod";

export * from "./auth.ts";
export * from "./exercises.ts";
export * from "./learning.ts";
export * from "./yoga.ts";
export * from "./plans.ts";

export const healthResponseSchema = z.strictObject({
  data: z.strictObject({ status: z.literal("ok") }),
});

export const apiErrorResponseSchema = z.strictObject({
  error: z.strictObject({
    code: z.string().min(1),
    message: z.string().min(1),
    requestId: z.uuid(),
    fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
