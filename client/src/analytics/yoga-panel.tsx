import { yogaAnalyticsResponseSchema } from "@repmetrics/shared";
import { useQuery } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { Link } from "react-router";
import { getAuthErrorMessage, request } from "../auth/api.ts";
import { Card, CardTitle } from "../ui/card.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";

function formatHold(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem ? `${mins}m ${rem}s` : `${mins} min`;
}

export function YogaAnalyticsPanel({
  range,
}: {
  range: { from: string; to: string; timezone: string };
}) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const query = useQuery({
    queryKey: ["analytics", ownerId, "yoga", range],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        from: range.from,
        to: range.to,
        timezone: range.timezone,
      });
      const response = await request(`/analytics/yoga?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      return yogaAnalyticsResponseSchema.parse(await response.json()).data;
    },
  });

  if (query.isPending) return <LoadingState />;
  if (query.isError) return <ErrorNotice>{getAuthErrorMessage(query.error)}</ErrorNotice>;
  const data = query.data;

  return (
    <Card aria-labelledby="yoga-analytics-heading" className="space-y-4">
      <div>
        <CardTitle id="yoga-analytics-heading" className="inline-flex items-center gap-2">
          <Sparkles className="size-4 text-accent" aria-hidden="true" /> Yoga & Mobility Practice
        </CardTitle>
        <p className="mt-1 text-xs text-muted">
          Tracked separately from strength volume (kg·reps) using completed yoga and mobility
          sessions and timed holds.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-border bg-surface p-3">
          <p className="text-xs text-muted">Sessions</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{data.sessions}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-3">
          <p className="text-xs text-muted">Total hold time</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">
            {formatHold(data.totalHoldSeconds)}
          </p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-3">
          <p className="text-xs text-muted">Poses practiced</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{data.posesPracticed}</p>
        </div>
        <div className="rounded-lg border border-border bg-surface p-3">
          <p className="text-xs text-muted">Consistency</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{data.consistencyPercent}%</p>
        </div>
      </div>
      {data.recentSessions.length > 0 ? (
        <ul className="divide-y divide-border text-sm">
          {data.recentSessions.map((session) => (
            <li
              key={session.workoutId}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <Link
                to={`/app/workouts/${session.workoutId}`}
                className="font-medium text-ink underline-offset-4 hover:text-accent hover:underline"
              >
                {session.title}
              </Link>
              <span className="text-xs text-muted">
                {session.poseCount} poses · {formatHold(session.holdSeconds)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted">
          Complete a guided practice from the{" "}
          <Link to="/app/yoga" className="text-accent underline-offset-4 hover:underline">
            Yoga & Mindfulness library
          </Link>{" "}
          to see session consistency here.
        </p>
      )}
    </Card>
  );
}
