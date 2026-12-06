import { exerciseFiltersSchema } from "@repmetrics/shared";
import type { ExerciseDto, ExerciseFilters } from "@repmetrics/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUpRight, Dumbbell, Plus, Search } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { Input, Label, NativeSelect } from "../ui/form.tsx";
import { EmptyState, ErrorNotice, LoadingState } from "../ui/states.tsx";
import { exerciseKeys, listExercises } from "./api.ts";
import {
  categoryLabels,
  difficultyLabels,
  equipmentLabels,
  measurementLabels,
  muscleLabels,
  scopeLabels,
} from "./labels.ts";
import { useExerciseAccount } from "./scope.tsx";

const facetOptions = [
  { key: "muscle", label: "Muscle group", any: "All muscles", values: muscleLabels },
  { key: "equipment", label: "Equipment", any: "All equipment", values: equipmentLabels },
  { key: "category", label: "Category", any: "All categories", values: categoryLabels },
  { key: "difficulty", label: "Difficulty", any: "All difficulties", values: difficultyLabels },
  {
    key: "measurementType",
    label: "Measurement",
    any: "All measurements",
    values: measurementLabels,
  },
  {
    key: "scope",
    label: "Source",
    any: "All exercises",
    values: { catalog: scopeLabels.catalog, custom: scopeLabels.custom },
  },
] as const;

function ExerciseCard({ entry }: { entry: ExerciseDto }) {
  return (
    <Link
      to={entry.id}
      className="group block h-full rounded-xl border border-border bg-card p-4 hover:border-control hover:bg-surface focus-visible:outline-offset-2"
      aria-label={entry.name}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-selected text-accent">
          <Dumbbell className="size-[1.1rem]" aria-hidden="true" />
        </span>
        <ArrowUpRight className="size-4 text-muted group-hover:text-accent" aria-hidden="true" />
      </div>
      <h2 className="mt-3 text-base leading-snug font-semibold wrap-anywhere">{entry.name}</h2>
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
        {entry.isCustom && (
          <span className="rounded bg-selected px-2 py-1 text-accent">Custom</span>
        )}
      </div>
    </Link>
  );
}

export function ExerciseLibrary() {
  const { ownerId, accessToken } = useExerciseAccount();
  const [params, setParams] = useSearchParams();
  const latestParams = useRef(params);
  useLayoutEffect(() => {
    latestParams.current = params;
  }, [params]);
  const parsed = exerciseFiltersSchema.safeParse(Object.fromEntries(params));
  const filters = parsed.success ? parsed.data : {};
  const result = useInfiniteQuery({
    queryKey: exerciseKeys.list(ownerId, filters),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => listExercises(accessToken, filters, pageParam, signal),
    getNextPageParam: (page) => page.meta.nextCursor ?? undefined,
  });
  const entries = [
    ...new Map(
      result.data?.pages.flatMap((page) => page.data.map((entry) => [entry.id, entry] as const)),
    ).values(),
  ];
  const hasFilters = params.size > 0;

  function commitFilters(next: URLSearchParams) {
    latestParams.current = next;
    setParams(next);
  }

  function updateFilter(key: keyof ExerciseFilters, value: string) {
    const pending = latestParams.current;
    const valid = exerciseFiltersSchema.safeParse(Object.fromEntries(pending)).success;
    const next = new URLSearchParams(valid ? pending : undefined);
    if (value) next.set(key, value);
    else next.delete(key);
    commitFilters(next);
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Exercise library</h1>
          <p className="mt-2 text-sm text-muted">
            Browse the shared catalog or create movements for your own library.
          </p>
        </div>
        <Button asChild>
          <Link to="new">
            <Plus aria-hidden="true" /> New exercise
          </Link>
        </Button>
      </header>

      <Card aria-label="Find exercises" className="space-y-4">
        <form
          key={filters.q ?? ""}
          onSubmit={(event) => {
            event.preventDefault();
            const query = new FormData(event.currentTarget).get("q");
            if (typeof query === "string") updateFilter("q", query.trim());
          }}
        >
          <Label htmlFor="exercise-search">Search exercises</Label>
          <div className="mt-2 flex flex-wrap gap-2 sm:flex-nowrap">
            <Input
              id="exercise-search"
              name="q"
              type="search"
              defaultValue={filters.q}
              placeholder="Search by exercise name"
              maxLength={80}
            />
            <Button type="submit" variant="secondary">
              <Search aria-hidden="true" /> Search
            </Button>
          </div>
        </form>
        <div className="grid grid-cols-1 gap-3 min-[430px]:grid-cols-2 lg:grid-cols-3">
          {facetOptions.map(({ key, label, any, values }) => (
            <div className="min-w-0" key={key}>
              <Label htmlFor={`exercise-filter-${key}`}>{label}</Label>
              <NativeSelect
                className="mt-1.5"
                id={`exercise-filter-${key}`}
                value={filters[key] === "all" ? "" : (filters[key] ?? "")}
                onChange={(event) => updateFilter(key, event.target.value)}
              >
                <option value="">{any}</option>
                {Object.entries(values).map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </NativeSelect>
            </div>
          ))}
        </div>
        {hasFilters && (
          <Button
            variant="quiet"
            className="px-2"
            onClick={() => commitFilters(new URLSearchParams())}
          >
            Clear search and filters
          </Button>
        )}
      </Card>

      {result.isPending && <LoadingState />}
      {result.isError && (
        <div className="space-y-2">
          <ErrorNotice>{getAuthErrorMessage(result.error)}</ErrorNotice>
          <Button
            variant="secondary"
            onClick={() =>
              void (result.isFetchNextPageError ? result.fetchNextPage() : result.refetch())
            }
          >
            Try again
          </Button>
        </div>
      )}
      {result.isSuccess && !entries.length && (
        <EmptyState
          icon={Search}
          title={hasFilters ? "No matching exercises" : "Your exercise library is empty"}
          description={
            hasFilters
              ? "Try a different name or clear the filters."
              : "Create a custom exercise to add a movement to your library."
          }
        />
      )}
      {entries.length > 0 && (
        <>
          <p role="status" className="text-sm text-muted">
            Showing {entries.length} {entries.length === 1 ? "exercise" : "exercises"}
          </p>
          <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
            {entries.map((entry) => (
              <ExerciseCard key={entry.id} entry={entry} />
            ))}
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
          {result.isFetchingNextPage ? "Loading…" : "Load more exercises"}
        </Button>
      )}
    </div>
  );
}
