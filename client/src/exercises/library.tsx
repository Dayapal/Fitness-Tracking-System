import { exerciseFiltersSchema, inferExerciseLibrary } from "@repmetrics/shared";
import type { ExerciseDto, ExerciseFilters } from "@repmetrics/shared";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  ArrowDown,
  ArrowUpRight,
  Bookmark,
  Dumbbell,
  Plus,
  Search,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
import { AddToWorkoutButton, FavoriteButton } from "../learning/actions.tsx";
import { ExerciseThumbnail } from "../learning/media.tsx";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { cn } from "../ui/classes.ts";
import { Input, Label, NativeSelect } from "../ui/form.tsx";
import { EmptyState, ErrorNotice, LoadingState } from "../ui/states.tsx";
import { exerciseKeys, listExercises } from "./api.ts";
import {
  categoryLabels,
  difficultyLabels,
  equipmentLabels,
  libraryLabels,
  measurementLabels,
  movementPatternLabels,
  muscleLabels,
  scopeLabels,
  sortLabels,
  trainingTypeLabels,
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
    key: "trainingType",
    label: "Training type",
    any: "All training types",
    values: trainingTypeLabels,
  },
  {
    key: "movementPattern",
    label: "Movement pattern",
    any: "All patterns",
    values: movementPatternLabels,
  },
  {
    key: "scope",
    label: "Source",
    any: "All exercises",
    values: { catalog: scopeLabels.catalog, custom: scopeLabels.custom },
  },
  {
    key: "sort",
    label: "Sort by",
    any: sortLabels.name,
    values: {
      difficulty: sortLabels.difficulty,
      muscle: sortLabels.muscle,
      newest: sortLabels.newest,
    },
  },
] as const;

const libraryCopy = {
  all: {
    title: "Exercise library",
    subtitle: "Browse the shared catalog or create movements for your own library.",
  },
  bodyweight: {
    title: "Exercises Without Equipment",
    subtitle: "Bodyweight strength, cardio, core, and mobility drills you can perform anywhere.",
  },
  gym: {
    title: "Gym Exercises With Equipment",
    subtitle:
      "Form guides for dumbbells, barbells, cables, machines, kettlebells, bands, and specialty gear.",
  },
  yoga: {
    title: "Yoga & Flexibility",
    subtitle: "Poses, Sanskrit names, alignment cues, breathwork, and mindful recovery practices.",
  },
} as const;

const libraryTabs = [
  { value: "", label: "All libraries" },
  { value: "bodyweight", label: libraryLabels.bodyweight },
  { value: "gym", label: libraryLabels.gym },
  { value: "yoga", label: libraryLabels.yoga },
] as const;

function ExerciseCard({ entry }: { entry: ExerciseDto }) {
  const library = inferExerciseLibrary(entry);
  const Icon = library === "yoga" ? Sparkles : library === "bodyweight" ? UserCheck : Dumbbell;
  return (
    <article className="flex h-full flex-col rounded-xl border border-border bg-card p-4 hover:border-control hover:bg-surface">
      <div className="flex items-start justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-selected text-accent">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          {libraryLabels[library]}
        </span>
        <FavoriteButton exerciseId={entry.id} exerciseName={entry.name} compact />
      </div>
      <div className="mt-3">
        <ExerciseThumbnail entry={entry} showPlaceholder />
      </div>
      <Link
        to={entry.id}
        className="group block rounded-sm focus-visible:outline-offset-2"
        aria-label={entry.name}
      >
        <h2 className="flex items-start justify-between gap-2 text-base leading-snug font-semibold wrap-anywhere group-hover:text-accent">
          <span>{entry.name}</span>
          <ArrowUpRight
            className="mt-0.5 size-4 shrink-0 text-muted group-hover:text-accent"
            aria-hidden="true"
          />
        </h2>
        {entry.sanskritName && (
          <p className="mt-0.5 text-xs text-accent/90 italic">{entry.sanskritName}</p>
        )}
      </Link>
      <p className="mt-1 text-sm text-muted wrap-anywhere">
        {muscleLabels[entry.primaryMuscle]} <span aria-hidden="true">·</span>{" "}
        {entry.equipment.map((equipment) => equipmentLabels[equipment]).join(", ")}
      </p>
      {entry.description && (
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">{entry.description}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-medium">
        <span className="rounded border border-border px-2 py-1 text-muted">
          {categoryLabels[entry.category]}
        </span>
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
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        <Link
          to={entry.id}
          className="text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          View details
        </Link>
        <AddToWorkoutButton entry={entry} compact />
      </div>
    </article>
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

  const heading = libraryCopy[filters.library ?? "all"];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{heading.title}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">{heading.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <Link to="/app/explore/saved">
              <Bookmark aria-hidden="true" /> Saved
            </Link>
          </Button>
          <Button asChild>
            <Link to="new">
              <Plus aria-hidden="true" /> New exercise
            </Link>
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Library category">
        {libraryTabs.map((tab) => {
          const active = (filters.library ?? "") === tab.value;
          return (
            <button
              key={tab.value || "all"}
              type="button"
              aria-pressed={active}
              onClick={() => updateFilter("library", tab.value)}
              className={cn(
                "min-h-10 rounded-md border px-3.5 text-sm font-medium transition-colors",
                active
                  ? "border-accent bg-selected text-accent"
                  : "border-border bg-card text-muted hover:border-control hover:text-ink",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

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
