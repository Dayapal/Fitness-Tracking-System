import {
  exerciseListResponseSchema,
  yogaRoutineListResponseSchema,
  yogaRoutineResponseSchema,
} from "@repmetrics/shared";
import type { ExerciseFilters, YogaRoutineQuery } from "@repmetrics/shared";
import { request } from "../auth/api.ts";

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const yogaKeys = {
  poses: (ownerId: string, filters: ExerciseFilters) =>
    ["yoga", ownerId, "poses", filters] as const,
  routines: (ownerId: string, query: YogaRoutineQuery) =>
    ["yoga", ownerId, "routines", query] as const,
  routine: (ownerId: string, key: string) => ["yoga", ownerId, "routine", key] as const,
};

export async function listYogaPoses(
  token: string,
  filters: ExerciseFilters,
  cursor: string | null,
  signal: AbortSignal,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  if (cursor) params.set("cursor", cursor);
  const response = await request(`/yoga/poses?${params}`, { headers: bearer(token), signal });
  return exerciseListResponseSchema.parse(await response.json());
}

export async function listYogaRoutines(
  token: string,
  query: YogaRoutineQuery,
  signal: AbortSignal,
) {
  const params = new URLSearchParams();
  if (query.category) params.set("category", query.category);
  if (query.difficulty) params.set("difficulty", query.difficulty);
  const response = await request(`/yoga/routines?${params}`, { headers: bearer(token), signal });
  return yogaRoutineListResponseSchema.parse(await response.json()).data;
}

export async function getYogaRoutine(token: string, key: string, signal: AbortSignal) {
  const response = await request(`/yoga/routines/${encodeURIComponent(key)}`, {
    headers: bearer(token),
    signal,
  });
  return yogaRoutineResponseSchema.parse(await response.json()).data;
}
