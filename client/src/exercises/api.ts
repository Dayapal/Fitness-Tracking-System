import { exerciseListResponseSchema, exerciseResponseSchema } from "@repmetrics/shared";
import type { ExerciseFilters, ExerciseInput } from "@repmetrics/shared";
import { request } from "../auth/api.ts";

function authHeaders(accessToken: string) {
  return { Authorization: `Bearer ${accessToken}` };
}

export const exerciseKeys = {
  lists: (ownerId: string) => ["exercises", ownerId, "list"] as const,
  list: (ownerId: string, filters: ExerciseFilters) =>
    ["exercises", ownerId, "list", filters] as const,
  detail: (ownerId: string, id: string) => ["exercises", ownerId, "detail", id] as const,
};

export async function listExercises(
  token: string,
  filters: ExerciseFilters,
  cursor: string | null,
  signal: AbortSignal,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  if (cursor) params.set("cursor", cursor);
  const response = await request(`/exercises?${params}`, { headers: authHeaders(token), signal });
  return exerciseListResponseSchema.parse(await response.json());
}

export async function getExercise(token: string, id: string, signal: AbortSignal) {
  const response = await request(`/exercises/${encodeURIComponent(id)}`, {
    headers: authHeaders(token),
    signal,
  });
  return exerciseResponseSchema.parse(await response.json()).data;
}

export async function saveExercise(token: string, input: ExerciseInput, id?: string) {
  const path = id ? `/exercises/${encodeURIComponent(id)}` : "/exercises";
  const response = await request(path, {
    method: id ? "PATCH" : "POST",
    headers: { ...authHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return exerciseResponseSchema.parse(await response.json()).data;
}

export async function archiveExercise(token: string, id: string) {
  await request(`/exercises/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: authHeaders(token),
  });
}
