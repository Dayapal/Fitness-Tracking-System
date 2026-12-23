import { z } from "zod";
import { objectIdSchema } from "./auth.ts";
import { exerciseDtoSchema } from "./exercises.ts";

export const favoriteInputSchema = z.strictObject({
  exerciseId: objectIdSchema,
});

export const favoriteIdsResponseSchema = z.strictObject({
  data: z.array(objectIdSchema),
});

export const favoriteWriteResponseSchema = z.strictObject({
  data: z.strictObject({ exerciseId: objectIdSchema }),
});

export const favoriteListResponseSchema = z.strictObject({
  data: z.array(exerciseDtoSchema),
  meta: z.strictObject({
    limit: z.number().int().min(1).max(100),
    nextCursor: z.string().nullable(),
    hasMore: z.boolean(),
  }),
});

export type FavoriteInput = z.infer<typeof favoriteInputSchema>;
export type FavoriteListResponse = z.infer<typeof favoriteListResponseSchema>;
