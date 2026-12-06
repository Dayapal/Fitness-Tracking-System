import type { ExerciseDto } from "@repmetrics/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Dumbbell, Plus, Search } from "lucide-react";
import { useState } from "react";
import { getAuthErrorMessage } from "../auth/api.ts";
import { exerciseKeys, listExercises } from "../exercises/api.ts";
import { measurementLabels, muscleLabels } from "../exercises/labels.ts";
import { Button } from "../ui/button.tsx";
import { Input, Label } from "../ui/form.tsx";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "../ui/sheet.tsx";
import { EmptyState, ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";

export function ExercisePicker({
  onPick,
  disabled,
}: {
  onPick: (exercise: ExerciseDto) => void;
  disabled: boolean;
}) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const filters = { q: search };
  const exercises = useInfiniteQuery({
    queryKey: exerciseKeys.list(ownerId, filters),
    enabled: open,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => listExercises(accessToken, filters, pageParam, signal),
    getNextPageParam: (page) => page.meta.nextCursor ?? undefined,
  });
  const entries = [
    ...new Map(
      exercises.data?.pages.flatMap((page) =>
        page.data.map((exercise) => [exercise.id, exercise] as const),
      ),
    ).values(),
  ];
  return (
    <Sheet
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) setSearch("");
      }}
    >
      <SheetTrigger asChild>
        <Button disabled={disabled}>
          <Plus aria-hidden="true" /> Add exercise
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[24rem]">
        <SheetTitle className="pr-10 text-lg font-semibold">Add exercise</SheetTitle>
        <SheetDescription className="sr-only">
          Choose an exercise from your library.
        </SheetDescription>
        <form
          className="mt-5"
          onSubmit={(event) => {
            event.preventDefault();
            const q = new FormData(event.currentTarget).get("q");
            if (typeof q === "string") setSearch(q.trim());
          }}
        >
          <Label htmlFor="workout-exercise-search">Search exercises</Label>
          <div className="mt-2 flex gap-2">
            <Input
              id="workout-exercise-search"
              className="min-w-0"
              type="search"
              name="q"
              maxLength={80}
            />
            <Button type="submit" size="icon" variant="secondary" aria-label="Search">
              <Search aria-hidden="true" />
            </Button>
          </div>
        </form>
        <div className="mt-4 space-y-2">
          {exercises.isPending && <LoadingState />}
          {exercises.isError && (
            <>
              <ErrorNotice>{getAuthErrorMessage(exercises.error)}</ErrorNotice>
              <Button variant="secondary" onClick={() => void exercises.refetch()}>
                Try again
              </Button>
            </>
          )}
          {exercises.isSuccess && entries.length === 0 && (
            <EmptyState
              icon={Dumbbell}
              title="No exercises found"
              description="Search for another name or add an exercise to your library."
            />
          )}
          {entries.map((exercise) => (
            <button
              key={exercise.id}
              type="button"
              onClick={() => {
                onPick(exercise);
                setOpen(false);
                setSearch("");
              }}
              className="flex min-h-12 w-full items-center justify-between gap-2 rounded-md border border-border bg-card px-3 py-2 text-left hover:bg-selected"
            >
              <span className="min-w-0">
                <span className="block font-semibold wrap-anywhere">{exercise.name}</span>
                <span className="block text-xs text-muted wrap-anywhere">
                  {muscleLabels[exercise.primaryMuscle]} ·{" "}
                  {measurementLabels[exercise.measurementType]}
                </span>
              </span>
              <Plus className="size-4 shrink-0" aria-hidden="true" />
            </button>
          ))}
          {exercises.hasNextPage && (
            <Button
              variant="secondary"
              disabled={exercises.isFetchingNextPage}
              onClick={() => void exercises.fetchNextPage()}
            >
              Load more exercises
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
