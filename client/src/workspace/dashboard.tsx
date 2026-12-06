import { ArrowUpRight, Plus } from "lucide-react";
import { lazy, Suspense } from "react";
import { Link } from "react-router";
import { ActivityPanel } from "../analytics/activity.tsx";
import { useOverview } from "../analytics/api.ts";
import { MuscleDistribution } from "../analytics/muscles.tsx";
import {
  Comparison,
  Kpis,
  PanelError,
  PanelLoading,
  RecentWorkouts,
  TrainingTrends,
} from "../analytics/panels.tsx";
import { RangeControls, useAnalyticsRange } from "../analytics/range.tsx";
import { StrengthPanel } from "../analytics/strength.tsx";
import { useAuth } from "../auth/session.tsx";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { useActiveWorkout } from "../workouts/api.ts";
import { useWorkspaceAccount } from "./data.tsx";
import { DetailsTable } from "./profile.tsx";

const DashboardGoals = lazy(() => import("../planning/dashboard-goals.tsx"));

export function DashboardPage() {
  const { state } = useAuth();
  const { preferences } = useWorkspaceAccount();
  const filters = useAnalyticsRange();
  const active = useActiveWorkout();
  const { bucket } = filters;
  const rawExercise = filters.search.get("exercise");
  const exercise = rawExercise && /^[a-f0-9]{24}$/.test(rawExercise) ? rawExercise : undefined;
  const query = useOverview(filters.range, bucket);
  const data = query.data;
  const displayName = state.status === "signed-in" ? state.session.user.displayName : "";
  const today = new Intl.DateTimeFormat(undefined, {
    dateStyle: "full",
    timeZone: preferences.timezone,
  }).format(new Date());
  return (
    <div className="grid min-w-0 gap-4">
      <header className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-border bg-[linear-gradient(115deg,var(--selected),var(--card)_68%)] p-4 sm:p-6">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold text-accent">{today}</p>
          <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
            Training overview
          </h1>
          <p className="mt-2 text-sm text-muted wrap-anywhere">Welcome, {displayName}.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild>
            <Link to={active.data ? "/app/workouts/active" : "/app/workouts/start"}>
              {active.data ? <ArrowUpRight aria-hidden="true" /> : <Plus aria-hidden="true" />}
              {active.data ? "Resume workout" : "Start workout"}
            </Link>
          </Button>
          <Button asChild variant="quiet" className="px-2 sm:px-4">
            <Link to={filters.link("/app/analytics", { bucket })}>
              Analytics <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </header>
      <RangeControls filters={filters} grouping />
      {query.isPending ? (
        <PanelLoading title="training overview" />
      ) : query.isError ? (
        <PanelError
          title="Could not load training overview"
          error={query.error}
          retry={() => void query.refetch()}
        />
      ) : (
        data && (
          <>
            <Kpis data={data} units={preferences.units} />
            <Suspense fallback={<PanelLoading title="goal progress" />}>
              <DashboardGoals />
            </Suspense>
            {data.totals.workouts > 0 && (
              <>
                <TrainingTrends data={data} units={preferences.units} bucket={bucket} />
                <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                  <StrengthPanel
                    range={filters.range}
                    {...(exercise ? { exerciseId: exercise } : {})}
                    onExercise={(id) => filters.update({ exercise: id })}
                    link={filters.link("/app/analytics/strength", exercise ? { exercise } : {})}
                  />
                  <MuscleDistribution
                    data={data.muscleSummary}
                    units={preferences.units}
                    link={filters.link("/app/analytics/muscles")}
                  />
                </div>
              </>
            )}
            {(data.totals.workouts > 0 || data.previousPeriod.workouts.prior > 0) && (
              <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <ActivityPanel
                  range={filters.range}
                  consistency={data.consistency}
                  link={filters.link("/app/calendar")}
                />
                <Comparison data={data} units={preferences.units} />
              </div>
            )}
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              <RecentWorkouts
                data={data}
                history={`/app/workouts?from=${filters.range.from}&to=${filters.range.to}`}
              />
              <Card aria-label="Workspace preferences">
                <CardTitle>Workspace preferences</CardTitle>
                <DetailsTable
                  caption="Workspace preferences"
                  rows={[
                    [
                      "Weight units",
                      preferences.units === "metric" ? "Kilograms (kg)" : "Pounds (lb)",
                    ],
                    ["Time zone", preferences.timezone.replaceAll("_", " ")],
                    [
                      "Appearance",
                      preferences.theme[0]?.toUpperCase() + preferences.theme.slice(1),
                    ],
                  ]}
                />
                <Link
                  className="mt-3 inline-flex min-h-10 items-center rounded text-sm font-semibold text-accent hover:underline"
                  to="/app/settings"
                >
                  Edit preferences
                </Link>
              </Card>
            </div>
          </>
        )
      )}
    </div>
  );
}
