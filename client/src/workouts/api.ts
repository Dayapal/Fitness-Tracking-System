import {
  activeWorkoutResponseSchema,
  exercisePerformanceResponseSchema,
  workoutHistoryResponseSchema,
  workoutResponseSchema,
} from "@repmetrics/shared/workouts";
import type {
  WorkoutCreate,
  WorkoutHistoryFilters,
  WorkoutPatch,
} from "@repmetrics/shared/workouts";
import { useQuery } from "@tanstack/react-query";
import { request } from "../auth/api.ts";
import { useWorkspaceAccount } from "../workspace/data.tsx";

export const workoutKeys = {
  active: (ownerId: string) => ["workouts", ownerId, "active"] as const,
  detail: (ownerId: string, id: string) => ["workouts", ownerId, "detail", id] as const,
  history: (ownerId: string) => ["workouts", ownerId, "history"] as const,
  performance: (ownerId: string) => ["workouts", ownerId, "performance"] as const,
};

const path = (id?: string) => (id ? `/workouts/${encodeURIComponent(id)}` : "/workouts");
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

async function postWorkout(token: string, url: string, key: string, body?: object) {
  const response = await request(url, {
    method: "POST",
    headers: {
      ...bearer(token),
      "Idempotency-Key": key,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return workoutResponseSchema.parse(await response.json()).data;
}

export const startWorkout = (token: string, key: string, body: WorkoutCreate = {}) =>
  postWorkout(token, path(), key, body);
export const finishWorkout = (token: string, id: string, revision: number, key: string) =>
  postWorkout(token, `${path(id)}/complete`, key, { revision });
export const duplicateWorkout = (token: string, id: string, key: string) =>
  postWorkout(token, `${path(id)}/duplicate`, key);

export async function patchWorkout(token: string, id: string, patch: WorkoutPatch) {
  const response = await request(path(id), {
    method: "PATCH",
    headers: { ...bearer(token), "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  return workoutResponseSchema.parse(await response.json()).data;
}

export async function deleteWorkout(token: string, id: string, revision: number) {
  await request(path(id), {
    method: "DELETE",
    headers: { ...bearer(token), "If-Match": `"${revision}"` },
  });
}

export async function workoutHistory(
  token: string,
  filters: WorkoutHistoryFilters,
  cursor: string | null,
  signal: AbortSignal,
  limit?: number,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  if (cursor) params.set("cursor", cursor);
  if (limit) params.set("limit", String(limit));
  const response = await request(`${path()}?${params}`, { headers: bearer(token), signal });
  return workoutHistoryResponseSchema.parse(await response.json());
}

export async function previousPerformance(token: string, exerciseId: string, signal: AbortSignal) {
  const response = await request(
    `/exercises/${encodeURIComponent(exerciseId)}/performance?limit=3`,
    { headers: bearer(token), signal },
  );
  return exercisePerformanceResponseSchema.parse(await response.json()).data;
}

export function useActiveWorkout() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useQuery({
    queryKey: workoutKeys.active(ownerId),
    queryFn: async ({ signal }) => {
      const response = await request(`${path()}/active`, { headers: bearer(accessToken), signal });
      return activeWorkoutResponseSchema.parse(await response.json()).data;
    },
  });
}

export function useWorkout(id: string) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useQuery({
    queryKey: workoutKeys.detail(ownerId, id),
    queryFn: ({ signal }) => getWorkout(accessToken, id, signal),
  });
}

export async function getWorkout(token: string, id: string, signal?: AbortSignal) {
  const response = await request(path(id), {
    headers: bearer(token),
    ...(signal ? { signal } : {}),
  });
  return workoutResponseSchema.parse(await response.json()).data;
}
