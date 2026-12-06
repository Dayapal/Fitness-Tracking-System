import { Link } from "react-router";
import { Card, CardTitle } from "../ui/card.tsx";
import { LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { useDashboardGoals } from "./api.ts";
import { PlanningError } from "./controls.tsx";
import { GoalProgress } from "./goal-progress.tsx";

export default function DashboardGoals() {
  const {
    preferences: { units },
  } = useWorkspaceAccount();
  const goals = useDashboardGoals();
  return (
    <Card aria-label="Goal progress" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>Goal progress</CardTitle>
        <Link to="/app/goals" className="rounded text-sm font-semibold text-accent hover:underline">
          View goals
        </Link>
      </div>
      {goals.isPending ? (
        <LoadingState />
      ) : goals.isError ? (
        <PlanningError error={goals.error} retry={() => void goals.refetch()} />
      ) : goals.data.length ? (
        <ul className="grid gap-3 lg:grid-cols-3">
          {goals.data.map((goal) => (
            <li key={goal.id} className="min-w-0 rounded-md border border-border bg-surface p-3">
              <GoalProgress goal={goal} units={units} link />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <p>Set a target to track your progress here.</p>
          <Link to="/app/goals/new" className="rounded font-semibold text-accent hover:underline">
            Create goal
          </Link>
        </div>
      )}
    </Card>
  );
}
