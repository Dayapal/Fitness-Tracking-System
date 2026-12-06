import type { WorkoutHistoryFilters } from "@repmetrics/shared/workouts";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Copy,
  Dumbbell,
  Pencil,
  Plus,
} from "lucide-react";
import { useRef } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { getAuthErrorMessage, getRequestErrorCode } from "../auth/api.ts";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { Input, Label, NativeSelect } from "../ui/form.tsx";
import { EmptyState, ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { DeleteWorkout } from "./actions.tsx";
import {
  duplicateWorkout,
  startWorkout,
  useActiveWorkout,
  useWorkout,
  workoutHistory,
  workoutKeys,
} from "./api.ts";
import { describeSet } from "./sets.tsx";
import { formatDuration } from "./timer.tsx";

function formatDate(instant: string, timeZone: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(instant));
}

export function WorkoutHistoryPage() {
  const { ownerId, accessToken, preferences } = useWorkspaceAccount();
  const [params, setParams] = useSearchParams();
  const active = useActiveWorkout();
  const filters: WorkoutHistoryFilters = {
    q: params.get("q")?.slice(0, 120),
    from: params.get("from") ?? undefined,
    to: params.get("to") ?? undefined,
    sort: params.get("sort") === "oldest" ? "oldest" : "newest",
    exerciseId: params.get("exerciseId") ?? undefined,
  };
  const history = useInfiniteQuery({
    queryKey: [...workoutKeys.history(ownerId), filters, preferences.timezone],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => workoutHistory(accessToken, filters, pageParam, signal),
    getNextPageParam: (page) => page.meta.nextCursor ?? undefined,
  });
  const entries = [
    ...new Map(
      history.data?.pages.flatMap((page) =>
        page.data.map((workout) => [workout.id, workout] as const),
      ),
    ).values(),
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Workouts</h1>
          <p className="mt-2 text-sm text-muted">
            Log a session or review your completed training.
          </p>
        </div>
        <Button asChild>
          <Link to={active.data ? "/app/workouts/active" : "/app/workouts/start"}>
            {active.data ? <ArrowRight aria-hidden="true" /> : <Plus aria-hidden="true" />}
            {active.data ? "Resume workout" : "Start workout"}
          </Link>
        </Button>
      </header>
      <Card aria-label="Workout history filters">
        <form
          key={params.toString()}
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const next = new URLSearchParams();
            for (const [key, value] of new FormData(event.currentTarget))
              if (typeof value === "string" && value.trim()) next.set(key, value.trim());
            setParams(next);
          }}
        >
          <div className="min-w-36 grow">
            <Label htmlFor="history-query">Search by title or exercise</Label>
            <Input
              id="history-query"
              name="q"
              className="mt-1"
              defaultValue={filters.q}
              maxLength={120}
            />
          </div>
          <div>
            <Label htmlFor="history-from">From date</Label>
            <Input
              id="history-from"
              type="date"
              name="from"
              className="mt-1"
              defaultValue={filters.from}
            />
          </div>
          <div>
            <Label htmlFor="history-to">Before date</Label>
            <Input
              id="history-to"
              type="date"
              name="to"
              className="mt-1"
              defaultValue={filters.to}
            />
          </div>
          <div>
            <Label htmlFor="history-sort">Sort</Label>
            <NativeSelect
              id="history-sort"
              name="sort"
              className="mt-1"
              defaultValue={filters.sort}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </NativeSelect>
          </div>
          {filters.exerciseId && (
            <input type="hidden" name="exerciseId" value={filters.exerciseId} />
          )}
          <Button type="submit" variant="secondary">
            Apply filters
          </Button>
          {params.size > 0 && (
            <Button variant="quiet" onClick={() => setParams({})}>
              Clear filters
            </Button>
          )}
        </form>
        <p className="mt-2 text-xs text-muted">Dates use {preferences.timezone}.</p>
      </Card>
      {history.isPending && <LoadingState />}
      {history.isError && (
        <div className="space-y-2">
          <ErrorNotice>{getAuthErrorMessage(history.error)}</ErrorNotice>
          <Button
            variant="secondary"
            onClick={() =>
              void (history.isFetchNextPageError ? history.fetchNextPage() : history.refetch())
            }
          >
            Try again
          </Button>
        </div>
      )}
      {history.isSuccess && entries.length === 0 && (
        <EmptyState
          icon={ClipboardList}
          title={params.size ? "No matching workouts" : "No completed workouts"}
          description={
            params.size
              ? "Try a different search or date range."
              : "Finish a workout to add it to your history."
          }
        />
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        {entries.map((workout) => (
          <Link
            key={workout.id}
            to={workout.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-4 hover:bg-surface"
          >
            <div className="min-w-0">
              <h2 className="font-semibold wrap-anywhere">{workout.title}</h2>
              <p className="mt-1 text-sm text-muted">
                {workout.completedAt ? formatDate(workout.completedAt, preferences.timezone) : ""} ·{" "}
                {workout.exerciseCount} {workout.exerciseCount === 1 ? "exercise" : "exercises"} ·{" "}
                {formatDuration(workout.durationSeconds ?? 0)}
              </p>
            </div>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-accent" />
          </Link>
        ))}
      </div>
      {history.hasNextPage && (
        <Button
          variant="secondary"
          disabled={history.isFetching}
          onClick={() => void history.fetchNextPage()}
        >
          <ArrowDown aria-hidden="true" /> Load more workouts
        </Button>
      )}
    </div>
  );
}

export function StartWorkoutPage() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const active = useActiveWorkout();
  const client = useQueryClient();
  const navigate = useNavigate();
  const key = useRef<string | null>(null);
  const start = useMutation({
    mutationFn: () => startWorkout(accessToken, (key.current ??= crypto.randomUUID())),
    onSuccess: (workout) => {
      client.setQueryData(workoutKeys.active(ownerId), workout);
      navigate("/app/workouts/active", { replace: true });
    },
    onError: (error) => {
      if (
        getRequestErrorCode(error) === "ACTIVE_DRAFT_EXISTS" ||
        getRequestErrorCode(error) === "IDEMPOTENCY_RESULT_CHANGED"
      )
        void active.refetch();
    },
  });
  if (active.data) return <Navigate to="/app/workouts/active" replace />;
  return (
    <Card aria-labelledby="workout-start-title" className="max-w-xl space-y-4">
      <div className="grid size-10 place-items-center rounded-md bg-selected text-accent">
        <Dumbbell aria-hidden="true" className="size-5" />
      </div>
      <h1 id="workout-start-title" className="text-2xl font-semibold">
        Start a workout
      </h1>
      <p className="text-sm text-muted">
        Add exercises and log your sets. You can leave and resume the draft later.
      </p>
      {start.isError && <ErrorNotice>{getAuthErrorMessage(start.error)}</ErrorNotice>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={start.isPending || active.isPending} onClick={() => start.mutate()}>
          {start.isPending ? "Starting…" : "Start workout"}
        </Button>
        <Button variant="quiet" asChild>
          <Link to="/app/workouts">Workout history</Link>
        </Button>
      </div>
    </Card>
  );
}

export function WorkoutDetailPage() {
  const { workoutId = "" } = useParams();
  const { ownerId, accessToken, preferences } = useWorkspaceAccount();
  const workout = useWorkout(workoutId);
  const active = useActiveWorkout();
  const client = useQueryClient();
  const navigate = useNavigate();
  const key = useRef<{ workoutId: string; value: string } | null>(null);
  const duplicate = useMutation({
    mutationFn: () => {
      if (key.current?.workoutId !== workoutId) {
        key.current = { workoutId, value: crypto.randomUUID() };
      }
      return duplicateWorkout(accessToken, workoutId, key.current.value);
    },
    onSuccess: (draft) => {
      client.setQueryData(workoutKeys.active(ownerId), draft);
      navigate("/app/workouts/active");
    },
    onError: (error) => {
      const code = getRequestErrorCode(error);
      if (code === "ACTIVE_DRAFT_EXISTS" || code === "IDEMPOTENCY_RESULT_CHANGED") {
        void active.refetch();
      }
    },
  });
  if (workout.isPending) return <LoadingState />;
  if (workout.isError)
    return (
      <div className="space-y-3">
        <ErrorNotice>{getAuthErrorMessage(workout.error)}</ErrorNotice>
        <Button asChild variant="secondary">
          <Link to="/app/workouts">Back to workouts</Link>
        </Button>
      </div>
    );
  if (workout.data.status === "draft") return <Navigate to="/app/workouts/active" replace />;
  const item = workout.data;

  return (
    <div className="space-y-5">
      <header className="border-b border-border pb-5">
        <Link
          to="/app/workouts"
          className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"
        >
          <ArrowLeft aria-hidden="true" className="size-4" /> Back to workouts
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight wrap-anywhere sm:text-4xl">
              {item.title}
            </h1>
            <p className="mt-2 text-sm text-muted">
              {item.completedAt ? formatDate(item.completedAt, preferences.timezone) : ""} ·{" "}
              {formatDuration(item.durationSeconds ?? 0)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link to="edit">
                <Pencil aria-hidden="true" /> Edit workout
              </Link>
            </Button>
            {active.data ? (
              <Button asChild variant="secondary">
                <Link to="/app/workouts/active">Resume active workout</Link>
              </Button>
            ) : (
              <Button
                variant="secondary"
                disabled={duplicate.isPending || active.isPending}
                onClick={() => duplicate.mutate()}
              >
                <Copy aria-hidden="true" />{" "}
                {duplicate.isPending ? "Duplicating…" : "Duplicate workout"}
              </Button>
            )}
            <DeleteWorkout
              id={item.id}
              revision={item.revision}
              draft={false}
              disabled={duplicate.isPending}
            />
          </div>
        </div>
      </header>
      {duplicate.isError && <ErrorNotice>{getAuthErrorMessage(duplicate.error)}</ErrorNotice>}
      {item.notes && (
        <Card aria-label="Workout notes">
          <CardTitle>Workout notes</CardTitle>
          <p className="mt-2 text-sm whitespace-pre-wrap wrap-anywhere">{item.notes}</p>
        </Card>
      )}
      {item.exercises.map((entry) => (
        <Card key={entry.entryId} aria-label={entry.snapshot.name}>
          <CardTitle className="wrap-anywhere">{entry.snapshot.name}</CardTitle>
          {entry.sets.length === 0 && <p className="mt-2 text-sm text-muted">No sets recorded.</p>}
          <ol className="mt-2 divide-y divide-border">
            {entry.sets.map((set, index) => (
              <li
                key={set.setId}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
              >
                <span>
                  <span className="mr-2 font-medium">Set {index + 1}</span>
                  {describeSet(set, entry.snapshot.measurementType, preferences.units)}
                  {set.rpe !== undefined && ` · RPE ${set.rpe}`}
                  {set.restSeconds !== undefined && ` · Rest ${formatDuration(set.restSeconds)}`}
                </span>
                <span className={set.completed ? "text-accent" : "text-muted"}>
                  {set.completed ? "Completed" : "Incomplete"}
                </span>
              </li>
            ))}
          </ol>
        </Card>
      ))}
    </div>
  );
}
