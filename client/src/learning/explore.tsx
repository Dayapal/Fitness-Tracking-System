import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bookmark, Compass, Dumbbell, Search, Sparkles, UserCheck } from "lucide-react";
import { Link, useNavigate } from "react-router";
import { exerciseKeys, listExercises } from "../exercises/api.ts";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { Input, Label } from "../ui/form.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { useFavoriteIds } from "./api.ts";

const tracks = [
  {
    library: "bodyweight",
    title: "Exercises Without Equipment",
    subtitle: "Train at home, outdoors, or anywhere with bodyweight movements and mobility.",
    tags: ["Push-ups", "Squats & Lunges", "Core", "Mobility"],
    to: "/app/exercises?library=bodyweight",
    Icon: UserCheck,
  },
  {
    library: "gym",
    title: "Gym Exercises With Equipment",
    subtitle: "Master dumbbells, barbells, cables, machines, kettlebells, and resistance bands.",
    tags: ["Dumbbells", "Barbells", "Cables", "Machines"],
    to: "/app/exercises?library=gym",
    Icon: Dumbbell,
  },
  {
    library: "yoga",
    title: "Yoga & Flexibility",
    subtitle: "Explore poses, Sanskrit names, alignment cues, breathwork, and guided sequences.",
    tags: ["Poses", "Pranayama", "Mobility", "Recovery"],
    to: "/app/yoga",
    Icon: Sparkles,
  },
] as const;

export function ExploreHubPage() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const navigate = useNavigate();
  const favorites = useFavoriteIds();
  const bodyweightQuery = useQuery({
    queryKey: exerciseKeys.list(ownerId, { library: "bodyweight" }),
    queryFn: ({ signal }) => listExercises(accessToken, { library: "bodyweight" }, null, signal),
    staleTime: 60_000,
  });
  const gymQuery = useQuery({
    queryKey: exerciseKeys.list(ownerId, { library: "gym" }),
    queryFn: ({ signal }) => listExercises(accessToken, { library: "gym" }, null, signal),
    staleTime: 60_000,
  });
  const yogaQuery = useQuery({
    queryKey: exerciseKeys.list(ownerId, { library: "yoga" }),
    queryFn: ({ signal }) => listExercises(accessToken, { library: "yoga" }, null, signal),
    staleTime: 60_000,
  });

  const counts = {
    bodyweight: bodyweightQuery.data?.data.length,
    gym: gymQuery.data?.data.length,
    yoga: yogaQuery.data?.data.length,
  };
  const savedCount = favorites.data?.length ?? 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
            <Compass className="size-3.5" aria-hidden="true" /> Explore & Learn
          </p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Training & Movement Library
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Discover bodyweight movements, gym equipment technique guides, and yoga practices—then
            add any movement directly into your workout.
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link to="/app/explore/saved">
            <Bookmark aria-hidden="true" /> Saved ({savedCount})
          </Link>
        </Button>
      </header>

      <Card aria-label="Quick search">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const q = new FormData(event.currentTarget).get("q");
            const trimmed = typeof q === "string" ? q.trim() : "";
            navigate(
              trimmed ? `/app/exercises?q=${encodeURIComponent(trimmed)}` : "/app/exercises",
            );
          }}
        >
          <Label htmlFor="explore-search">Search across all libraries</Label>
          <div className="mt-2 flex flex-wrap gap-2 sm:flex-nowrap">
            <Input
              id="explore-search"
              name="q"
              type="search"
              maxLength={80}
              placeholder="Search exercise name, muscle, or Sanskrit pose…"
            />
            <Button type="submit">
              <Search aria-hidden="true" /> Search
            </Button>
          </div>
        </form>
      </Card>

      <section aria-label="Learning categories" className="grid gap-4 lg:grid-cols-3">
        {tracks.map(({ library, title, subtitle, tags, to, Icon }) => {
          const count = counts[library];
          return (
            <Link
              key={library}
              to={to}
              className="group flex h-full flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-accent/60 hover:bg-surface focus-visible:outline-offset-2"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-11 place-items-center rounded-lg bg-selected text-accent">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                {count !== undefined && (
                  <span className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-muted">
                    {count === 0 ? "Coming soon" : `${count}${count >= 25 ? "+" : ""} loaded`}
                  </span>
                )}
              </div>
              <h2 className="mt-4 text-lg font-semibold tracking-tight text-ink">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-border bg-surface px-2 py-0.5 text-xs text-muted"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-medium text-accent">
                Browse library{" "}
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          );
        })}
      </section>

      <section className="grid gap-4 md:grid-cols-2" aria-label="Quick actions">
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Saved exercises</h2>
            <p className="mt-1 text-sm text-muted">
              Keep your go-to movements bookmarked for faster workout setup.
            </p>
          </div>
          <Button asChild variant="secondary">
            <Link to="/app/explore/saved">View saved ({savedCount})</Link>
          </Button>
        </Card>
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Templates & starter routines</h2>
            <p className="mt-1 text-sm text-muted">
              Start from structured splits or create reusable training routines.
            </p>
          </div>
          <Button asChild variant="secondary">
            <Link to="/app/templates">Open templates</Link>
          </Button>
        </Card>
      </section>
    </div>
  );
}
