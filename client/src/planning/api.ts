import {
  achievementsResponseSchema,
  goalResponseSchema,
  goalsResponseSchema,
  startersResponseSchema,
  templateResponseSchema,
  templatesResponseSchema,
} from "@repmetrics/shared/planning";
import type {
  Achievement,
  Goal,
  GoalInput,
  GoalPatch,
  TemplateCreate,
  TemplatePatch,
} from "@repmetrics/shared/planning";
import { workoutResponseSchema } from "@repmetrics/shared/workouts";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { request } from "../auth/api.ts";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { planningKeys } from "./keys.ts";

const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
const templatePath = (id: string) => `/templates/${encodeURIComponent(id)}`;
const goalPath = (id: string) => `/goals/${encodeURIComponent(id)}`;

async function parse<T>(
  token: string,
  path: string,
  schema: { parse: (value: unknown) => T },
  options?: RequestInit,
) {
  const response = await request(path, {
    ...options,
    headers: { ...auth(token), ...options?.headers },
  });
  return schema.parse(await response.json());
}

function write(method: "POST" | "PATCH", body: object): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

function url(path: string, filters: Record<string, string | undefined | null>) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  return `${path}?${query}`;
}

export function useTemplates(filters: { q?: string; folder?: string }) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useInfiniteQuery({
    queryKey: [...planningKeys.templates(ownerId), "list", filters],
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      parse(
        accessToken,
        url("/templates", { ...filters, cursor: pageParam }),
        templatesResponseSchema,
        { signal },
      ),
    getNextPageParam: ({ meta }) => meta.nextCursor ?? undefined,
  });
}

export function useStarters() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useQuery({
    queryKey: [...planningKeys.templates(ownerId), "starters"],
    queryFn: async ({ signal }) =>
      (await parse(accessToken, "/templates/starters", startersResponseSchema, { signal })).data,
  });
}

export function useTemplate(id?: string) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useQuery({
    queryKey: [...planningKeys.templates(ownerId), id],
    enabled: Boolean(id),
    queryFn: async ({ signal }) =>
      (await parse(accessToken, templatePath(id ?? ""), templateResponseSchema, { signal })).data,
  });
}

export async function createTemplate(token: string, input: TemplateCreate) {
  return (await parse(token, "/templates", templateResponseSchema, write("POST", input))).data;
}
export async function updateTemplate(token: string, id: string, input: TemplatePatch) {
  return (await parse(token, templatePath(id), templateResponseSchema, write("PATCH", input))).data;
}
export async function deleteTemplate(token: string, id: string, revision: number) {
  await request(templatePath(id), {
    method: "DELETE",
    headers: { ...auth(token), "If-Match": `"${revision}"` },
  });
}
export async function beginTemplate(token: string, id: string, key: string) {
  return (
    await parse(token, `${templatePath(id)}/start`, workoutResponseSchema, {
      method: "POST",
      headers: { "Idempotency-Key": key },
    })
  ).data;
}

export function useGoals(status?: Goal["status"]) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useInfiniteQuery({
    queryKey: [...planningKeys.evidence(ownerId), "goals", status],
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      parse(accessToken, url("/goals", { status, cursor: pageParam }), goalsResponseSchema, {
        signal,
      }),
    getNextPageParam: ({ meta }) => meta.nextCursor ?? undefined,
  });
}

export function useDashboardGoals() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useQuery({
    queryKey: [...planningKeys.evidence(ownerId), "dashboard"],
    queryFn: async ({ signal }) =>
      (await parse(accessToken, "/goals?status=active&limit=3", goalsResponseSchema, { signal }))
        .data,
  });
}

export function useGoal(id?: string) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useQuery({
    queryKey: [...planningKeys.evidence(ownerId), "goal", id],
    enabled: Boolean(id),
    queryFn: async ({ signal }) =>
      (await parse(accessToken, goalPath(id ?? ""), goalResponseSchema, { signal })).data,
  });
}

export async function createGoal(token: string, input: GoalInput) {
  return (await parse(token, "/goals", goalResponseSchema, write("POST", input))).data;
}
export async function updateGoal(token: string, id: string, input: GoalPatch) {
  return (await parse(token, goalPath(id), goalResponseSchema, write("PATCH", input))).data;
}
export async function deleteGoal(token: string, id: string) {
  await request(goalPath(id), { method: "DELETE", headers: auth(token) });
}

export function useAchievements(kind?: Achievement["kind"]) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useInfiniteQuery({
    queryKey: [...planningKeys.evidence(ownerId), "achievements", kind],
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      parse(
        accessToken,
        url("/achievements", { kind, cursor: pageParam }),
        achievementsResponseSchema,
        { signal },
      ),
    getNextPageParam: ({ meta }) => meta.nextCursor ?? undefined,
  });
}
