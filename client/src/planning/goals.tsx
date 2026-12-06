import { achievementKinds, goalStatuses } from "@repmetrics/shared/planning";
import { ArrowUpRight, Plus, Target, Trophy } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { Label, NativeSelect } from "../ui/form.tsx";
import { EmptyState, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { useAchievements, useGoals } from "./api.ts";
import { PageMore, PlanningError, PlanningHeader } from "./controls.tsx";
import { GoalProgress, statuses } from "./goal-progress.tsx";

export function GoalsPage() {
  const [params, update] = useSearchParams();
  const {
    preferences: { units },
  } = useWorkspaceAccount();
  const status = goalStatuses.find((value) => value === params.get("status"));
  const result = useGoals(status);
  const goals = result.data?.pages.flatMap(({ data }) => data) ?? [];
  return (
    <div className="grid min-w-0 gap-4">
      <PlanningHeader
        title="Training goals"
        description="Choose a measurable target and track completed workout evidence."
      >
        <Button asChild>
          <Link to="/app/goals/new">
            <Plus aria-hidden="true" /> New goal
          </Link>
        </Button>
        <Button asChild variant="quiet">
          <Link to="/app/achievements">
            Achievements <ArrowUpRight aria-hidden="true" />
          </Link>
        </Button>
      </PlanningHeader>
      <Label className="max-w-56">
        Goal status
        <NativeSelect
          className="mt-1"
          value={status ?? ""}
          onChange={(event) => update(event.target.value ? { status: event.target.value } : {})}
        >
          <option value="">All goals</option>
          {goalStatuses.map((item) => (
            <option key={item} value={item}>
              {statuses[item]}
            </option>
          ))}
        </NativeSelect>
      </Label>
      {result.isPending ? (
        <LoadingState />
      ) : result.isError && !result.data ? (
        <PlanningError error={result.error} retry={() => void result.refetch()} />
      ) : goals.length ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {goals.map((goal) => (
            <li key={goal.id} className="min-w-0">
              <Card>
                <GoalProgress goal={goal} units={units} link />
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={Target}
          title={status ? "No matching goals" : "No training goals"}
          description="Create a goal or choose another status to see saved targets."
        />
      )}
      <PageMore
        more={result.hasNextPage}
        pending={result.isFetchingNextPage}
        failed={result.isFetchNextPageError}
        load={() => void result.fetchNextPage()}
      />
    </div>
  );
}

const awards = {
  personalRecord: "Personal record",
  consistency: "Consistency",
  goal: "Goal achieved",
} as const;

export function AchievementsPage() {
  const [params, update] = useSearchParams();
  const {
    preferences: { timezone },
  } = useWorkspaceAccount();
  const date = new Intl.DateTimeFormat(undefined, { timeZone: timezone, dateStyle: "medium" });
  const kind = achievementKinds.find((value) => value === params.get("kind"));
  const result = useAchievements(kind);
  const entries = result.data?.pages.flatMap(({ data }) => data) ?? [];
  return (
    <div className="grid min-w-0 gap-4">
      <PlanningHeader
        title="Achievements"
        description="See goals, personal records, and streaks earned from completed workouts."
      >
        <Button asChild variant="secondary">
          <Link to="/app/goals">View goals</Link>
        </Button>
      </PlanningHeader>
      <Label className="max-w-56">
        Achievement type
        <NativeSelect
          className="mt-1"
          value={kind ?? ""}
          onChange={(event) => update(event.target.value ? { kind: event.target.value } : {})}
        >
          <option value="">All achievements</option>
          {achievementKinds.map((item) => (
            <option key={item} value={item}>
              {awards[item]}
            </option>
          ))}
        </NativeSelect>
      </Label>
      {result.isPending ? (
        <LoadingState />
      ) : result.isError && !result.data ? (
        <PlanningError error={result.error} retry={() => void result.refetch()} />
      ) : entries.length ? (
        <Card aria-label="Achievement history" className="py-2">
          <ul className="divide-y divide-border">
            {entries.map((award) => (
              <li key={award.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-selected text-accent">
                    <Trophy className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-semibold wrap-anywhere">{award.name}</h2>
                    <p className="text-xs text-muted">
                      {awards[award.kind]} · {date.format(new Date(award.earnedAt))}
                    </p>
                  </div>
                </div>
                <Link
                  to={`/app/workouts/${award.evidence.workoutId}`}
                  className="inline-flex min-h-10 items-center gap-1 rounded text-sm font-semibold text-accent hover:underline"
                >
                  Source workout <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState
          icon={Trophy}
          title="No achievements yet"
          description="Complete workouts and work toward a goal to earn achievements."
        />
      )}
      <PageMore
        more={result.hasNextPage}
        pending={result.isFetchingNextPage}
        failed={result.isFetchNextPageError}
        load={() => void result.fetchNextPage()}
      />
    </div>
  );
}
