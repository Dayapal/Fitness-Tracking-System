import type { ExerciseDto, YogaRoutine } from "@repmetrics/shared";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Search,
  Sparkles,
  Wind,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
import { difficultyLabels, flexibilityLabels } from "../exercises/labels.ts";
import { FavoriteButton } from "../learning/actions.tsx";
import { ExerciseThumbnail } from "../learning/media.tsx";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { cn } from "../ui/classes.ts";
import { Input, Label } from "../ui/form.tsx";
import { EmptyState, ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { listYogaPoses, listYogaRoutines, yogaKeys } from "./api.ts";

const tabs = [
  { id: "all", label: "All poses" },
  { id: "pranayama", label: "Pranayama & breath" },
  { id: "inversions", label: "Inversions" },
  { id: "routines", label: "10 Routines" },
] as const;

type TabId = (typeof tabs)[number]["id"];

const routineCategoryLabels: Record<YogaRoutine["category"], string> = {
  morning: "Morning",
  beginner: "Beginner",
  full_body: "Full body",
  flexibility: "Flexibility",
  flow: "Flow",
  relaxation: "Relaxation",
  mobility: "Mobility",
  sun_salutation: "Surya Namaskar",
};

function PoseCard({ pose }: { pose: ExerciseDto }) {
  const isInversion = pose.movementPattern === "inversion";
  const isBreath = pose.movementPattern === "breathwork";
  return (
    <article className="flex h-full flex-col rounded-xl border border-border bg-card p-4 hover:border-control hover:bg-surface">
      <div className="flex items-start justify-between gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-selected text-accent">
          {isBreath ? (
            <Wind className="size-[1.1rem]" aria-hidden="true" />
          ) : (
            <Sparkles className="size-[1.1rem]" aria-hidden="true" />
          )}
        </span>
        <FavoriteButton exerciseId={pose.id} exerciseName={pose.name} compact />
      </div>
      <div className="mt-3">
        <ExerciseThumbnail entry={pose} showPlaceholder />
      </div>
      <Link to={`/app/exercises/${pose.id}`} className="group block focus-visible:outline-offset-2">
        <h2 className="flex items-start justify-between gap-2 text-base leading-snug font-semibold wrap-anywhere group-hover:text-accent">
          <span>{pose.name}</span>
          <ArrowUpRight
            className="mt-0.5 size-4 shrink-0 text-muted group-hover:text-accent"
            aria-hidden="true"
          />
        </h2>
        {pose.sanskritName && (
          <p className="mt-0.5 text-xs font-medium text-accent/90 italic">{pose.sanskritName}</p>
        )}
      </Link>
      {pose.description && (
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-muted">{pose.description}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-medium">
        <span className="rounded border border-border px-2 py-0.5 text-muted">
          {difficultyLabels[pose.difficulty]}
        </span>
        {pose.holdSecondsDefault && (
          <span className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-muted">
            <Clock className="size-3" aria-hidden="true" /> {pose.holdSecondsDefault}s
          </span>
        )}
        {pose.flexibilityLevel && (
          <span className="rounded border border-border px-2 py-0.5 text-muted">
            {flexibilityLabels[pose.flexibilityLevel]}
          </span>
        )}
        {isInversion && pose.difficulty === "advanced" && (
          <span className="inline-flex items-center gap-1 rounded border border-error/40 bg-error/10 px-2 py-0.5 text-error">
            <AlertTriangle className="size-3" aria-hidden="true" /> Advanced inversion
          </span>
        )}
      </div>
    </article>
  );
}

function RoutineCard({ routine }: { routine: YogaRoutine }) {
  return (
    <Link
      to={`/app/yoga/routines/${routine.routineKey}`}
      className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-accent/60 hover:bg-surface focus-visible:outline-offset-2"
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="rounded bg-selected px-2 py-0.5 font-medium text-accent">
          {routineCategoryLabels[routine.category]}
        </span>
        <span className="inline-flex items-center gap-1 text-muted">
          <Clock className="size-3.5" aria-hidden="true" /> {routine.totalMinutes} min
        </span>
      </div>
      <h2 className="mt-3 text-lg font-semibold tracking-tight text-ink group-hover:text-accent">
        {routine.name}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{routine.description}</p>
      <div className="mt-4 flex flex-wrap gap-1.5 text-xs text-muted">
        <span className="rounded border border-border px-2 py-0.5">
          {difficultyLabels[routine.difficulty]}
        </span>
        <span className="rounded border border-border px-2 py-0.5">
          {routine.steps.length} steps
        </span>
        {routine.focusAreas.slice(0, 2).map((area) => (
          <span key={area} className="rounded border border-border px-2 py-0.5">
            {area}
          </span>
        ))}
      </div>
      <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-accent">
        View sequence <ArrowUpRight className="size-4" aria-hidden="true" />
      </span>
    </Link>
  );
}

export function YogaLibraryPage() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const [tab, setTab] = useState<TabId>("all");
  const [search, setSearch] = useState("");

  const poseFilters = {
    ...(search.trim() ? { q: search.trim() } : {}),
    ...(tab === "pranayama"
      ? { movementPattern: "breathwork" as const }
      : tab === "inversions"
        ? { movementPattern: "inversion" as const }
        : {}),
  };

  const poses = useInfiniteQuery({
    queryKey: yogaKeys.poses(ownerId, poseFilters),
    enabled: tab !== "routines",
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => listYogaPoses(accessToken, poseFilters, pageParam, signal),
    getNextPageParam: (page) => page.meta.nextCursor ?? undefined,
  });

  const routines = useQuery({
    queryKey: yogaKeys.routines(ownerId, {}),
    queryFn: ({ signal }) => listYogaRoutines(accessToken, {}, signal),
    staleTime: 60_000,
  });

  const poseItems = [
    ...new Map(
      poses.data?.pages.flatMap((page) => page.data.map((entry) => [entry.id, entry] as const)),
    ).values(),
  ];

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-5">
        <Link
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"
          to="/app/explore"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to Explore & Learn
        </Link>
        <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
          <Sparkles className="size-3.5" aria-hidden="true" /> Yoga & Mindfulness
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Yoga, Breathwork & Routines
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Learn standing, seated, backbend, balancing, restorative, and inversion poses with
          Sanskrit names, alignment cues, pranayama precautions, and guided sequences.
        </p>
      </header>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Yoga sections">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={cn(
              "min-h-10 rounded-md border px-3.5 text-sm font-medium transition-colors",
              tab === item.id
                ? "border-accent bg-selected text-accent"
                : "border-border bg-card text-muted hover:border-control hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "inversions" && (
        <div
          role="note"
          className="flex items-start gap-3 rounded-lg border border-error/40 bg-surface p-4 text-sm text-ink"
        >
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-error" aria-hidden="true" />
          <p className="leading-relaxed">
            Advanced inversions (<strong>Sarvangasana</strong>, <strong>Sirsasana</strong>,{" "}
            <strong>Pincha Mayurasana</strong>) require solid shoulder, neck, and core strength.
            Beginners should practice safer alternatives like <strong>Legs-Up-the-Wall</strong> or
            work under qualified supervision.
          </p>
        </div>
      )}

      {tab === "pranayama" && (
        <div
          role="note"
          className="flex items-start gap-3 rounded-lg border border-border bg-surface p-4 text-sm text-ink"
        >
          <Wind className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden="true" />
          <p className="leading-relaxed">
            Keep breathing calm and unforced. Never force breath retention—stop immediately and
            breathe naturally if you feel lightheaded, dizzy, or strained.
          </p>
        </div>
      )}

      {tab !== "routines" && (
        <>
          <Card aria-label="Search yoga poses">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const q = new FormData(event.currentTarget).get("q");
                if (typeof q === "string") setSearch(q);
              }}
            >
              <Label htmlFor="yoga-search">Search by English or Sanskrit name</Label>
              <div className="mt-2 flex flex-wrap gap-2 sm:flex-nowrap">
                <Input
                  id="yoga-search"
                  name="q"
                  type="search"
                  defaultValue={search}
                  maxLength={80}
                  placeholder="e.g. Warrior, Trikonasana, Balasana, Breathing…"
                />
                <Button type="submit" variant="secondary">
                  <Search aria-hidden="true" /> Search
                </Button>
              </div>
            </form>
          </Card>

          {poses.isPending && <LoadingState />}
          {poses.isError && (
            <div className="space-y-2">
              <ErrorNotice>{getAuthErrorMessage(poses.error)}</ErrorNotice>
              <Button variant="secondary" onClick={() => void poses.refetch()}>
                Try again
              </Button>
            </div>
          )}
          {poses.isSuccess && !poseItems.length && (
            <EmptyState
              icon={Sparkles}
              title="No matching yoga poses"
              description="Try another English or Sanskrit name, or browse all yoga routines."
            />
          )}
          {poseItems.length > 0 && (
            <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
              {poseItems.map((pose) => (
                <PoseCard key={pose.id} pose={pose} />
              ))}
            </div>
          )}
          {poses.hasNextPage && (
            <Button
              variant="secondary"
              disabled={poses.isFetching}
              onClick={() => void poses.fetchNextPage()}
            >
              <ArrowDown aria-hidden="true" />{" "}
              {poses.isFetchingNextPage ? "Loading…" : "Load more poses"}
            </Button>
          )}
        </>
      )}

      {(tab === "routines" || tab === "all") && (
        <section aria-labelledby="yoga-routines-heading" className="space-y-4 pt-2">
          <div>
            <h2 id="yoga-routines-heading" className="text-2xl font-semibold tracking-tight">
              Ready-to-Follow Yoga Routines
            </h2>
            <p className="mt-1 text-sm text-muted">
              Complete pose sequences with hold times, breathing cues, and transitions.
            </p>
          </div>
          {routines.isPending && <LoadingState />}
          {routines.isError && <ErrorNotice>{getAuthErrorMessage(routines.error)}</ErrorNotice>}
          {routines.data && (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {routines.data.map((routine) => (
                <RoutineCard key={routine.routineKey} routine={routine} />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
