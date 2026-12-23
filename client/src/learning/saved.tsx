import { useInfiniteQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Dumbbell,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { Link } from "react-router";
import { inferExerciseLibrary } from "@repmetrics/shared";
import { getAuthErrorMessage } from "../auth/api.ts";
import {
  difficultyLabels,
  equipmentLabels,
  measurementLabels,
  muscleLabels,
} from "../exercises/labels.ts";
import { Button } from "../ui/button.tsx";
import { EmptyState, ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { AddToWorkoutButton, FavoriteButton } from "./actions.tsx";
import { favoriteKeys, listFavorites } from "./api.ts";
import { ExerciseThumbnail } from "./media.tsx";

export function SavedExercisesPage() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const result = useInfiniteQuery({
    queryKey: favoriteKeys.lists(ownerId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => listFavorites(accessToken, pageParam, signal),
    getNextPageParam: (page) => page.meta.nextCursor ?? undefined,
  });
  const entries = [
    ...new Map(
      result.data?.pages.flatMap((page) => page.data.map((entry) => [entry.id, entry] as const)),
    ).values(),
  ];

  return (
    <div className="space-y-5">
      <header className="border-b border-border pb-5">
        <Link
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"
          to="/app/explore"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to Explore & Learn
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Saved exercises</h1>
            <p className="mt-2 text-sm text-muted">
              Your bookmarked movements ready to review or add to a workout.
            </p>
          </div>
          <Button asChild variant="secondary">
            <Link to="/app/exercises">Browse library</Link>
          </Button>
        </div>
      </header>

      {result.isPending && <LoadingState />}
      {result.isError && (
        <div className="space-y-2">
          <ErrorNotice>{getAuthErrorMessage(result.error)}</ErrorNotice>
          <Button variant="secondary" onClick={() => void result.refetch()}>
            Try again
          </Button>
        </div>
      )}
      {result.isSuccess && !entries.length && (
        <EmptyState
          icon={Bookmark}
          title="No saved exercises yet"
          description="Bookmark any exercise from the library to keep it handy here."
        />
      )}
      {entries.length > 0 && (
        <>
          <p role="status" className="text-sm text-muted">
            {entries.length} saved {entries.length === 1 ? "exercise" : "exercises"}
          </p>
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {entries.map((entry) => {
              const library = inferExerciseLibrary(entry);
              const Icon =
                library === "yoga" ? Sparkles : library === "bodyweight" ? UserCheck : Dumbbell;
              return (
                <article
                  key={entry.id}
                  className="flex h-full flex-col rounded-xl border border-border bg-card p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="grid size-9 shrink-0 place-items-center rounded-md bg-selected text-accent">
                      <Icon className="size-[1.1rem]" aria-hidden="true" />
                    </span>
                    <FavoriteButton exerciseId={entry.id} exerciseName={entry.name} compact />
                  </div>
                  <div className="mt-3">
                    <ExerciseThumbnail entry={entry} showPlaceholder />
                  </div>
                  <Link
                    to={`/app/exercises/${entry.id}`}
                    className="group block rounded-sm focus-visible:outline-offset-2"
                  >
                    <h2 className="flex items-center justify-between gap-2 text-base leading-snug font-semibold wrap-anywhere group-hover:text-accent">
                      <span>{entry.name}</span>
                      <ArrowUpRight
                        className="size-4 shrink-0 text-muted group-hover:text-accent"
                        aria-hidden="true"
                      />
                    </h2>
                  </Link>
                  <p className="mt-1 text-sm text-muted wrap-anywhere">
                    {muscleLabels[entry.primaryMuscle]} <span aria-hidden="true">·</span>{" "}
                    {entry.equipment.map((equipment) => equipmentLabels[equipment]).join(", ")}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-medium">
                    <span className="rounded border border-border px-2 py-1 text-muted">
                      {difficultyLabels[entry.difficulty]}
                    </span>
                    <span className="rounded border border-border px-2 py-1 text-muted">
                      {measurementLabels[entry.measurementType]}
                    </span>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                    <Link
                      to={`/app/exercises/${entry.id}`}
                      className="text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
                    >
                      View details
                    </Link>
                    <AddToWorkoutButton entry={entry} compact />
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
      {result.hasNextPage && (
        <Button
          variant="secondary"
          disabled={result.isFetching}
          onClick={() => void result.fetchNextPage()}
        >
          <ArrowDown aria-hidden="true" />{" "}
          {result.isFetchingNextPage ? "Loading…" : "Load more saved exercises"}
        </Button>
      )}
    </div>
  );
}
