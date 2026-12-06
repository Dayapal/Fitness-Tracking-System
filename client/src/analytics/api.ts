import {
  analyticsActivityResponseSchema,
  analyticsMusclesResponseSchema,
  analyticsOverviewResponseSchema,
  analyticsStrengthResponseSchema,
  recordsResponseSchema,
} from "@repmetrics/shared/analytics";
import type { RecordEvent } from "@repmetrics/shared/analytics";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { request } from "../auth/api.ts";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { analyticsKey } from "./keys.ts";

export type DateRange = { from: string; to: string; timezone: string };
type Filters = Record<string, string | undefined>;

async function read<T>(
  token: string,
  path: string,
  filters: Filters,
  signal: AbortSignal,
  schema: { parse: (input: unknown) => T },
) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  const response = await request(`${path}?${query}`, {
    signal,
    headers: { Authorization: `Bearer ${token}` },
  });
  return schema.parse(await response.json());
}

function useAnalyticsQuery<T>(
  path: string,
  filters: Filters,
  schema: { parse: (input: unknown) => { data: T } },
  enabled = true,
) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useQuery({
    queryKey: [...analyticsKey(ownerId), path, filters],
    enabled,
    queryFn: async ({ signal }) => (await read(accessToken, path, filters, signal, schema)).data,
  });
}

export const useOverview = (range: DateRange, bucket: "week" | "month") =>
  useAnalyticsQuery("/analytics/overview", { ...range, bucket }, analyticsOverviewResponseSchema);
export const useActivity = (range: DateRange, enabled = true) =>
  useAnalyticsQuery("/analytics/activity", range, analyticsActivityResponseSchema, enabled);
export const useStrength = (range: DateRange, exerciseId?: string) =>
  useAnalyticsQuery(
    "/analytics/strength",
    { ...range, exerciseId },
    analyticsStrengthResponseSchema,
    Boolean(exerciseId),
  );
export const useMuscles = (range: DateRange, muscle?: string) =>
  useAnalyticsQuery("/analytics/muscles", { ...range, muscle }, analyticsMusclesResponseSchema);

export function useRecords(
  filters: { kind?: RecordEvent["kind"] | undefined; exerciseId?: string | undefined },
  timeline?: DateRange,
  pageSize = 25,
) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const path = timeline ? "/records/timeline" : "/records";
  const query = { ...timeline, ...filters, limit: String(pageSize) };
  return useInfiniteQuery({
    queryKey: [...analyticsKey(ownerId), path, query],
    initialPageParam: null as string | null,
    queryFn: ({ signal, pageParam }) =>
      read(
        accessToken,
        path,
        { ...query, cursor: pageParam ?? undefined },
        signal,
        recordsResponseSchema,
      ),
    getNextPageParam: ({ meta }) => meta.nextCursor ?? undefined,
  });
}
