import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, ClipboardList, Layers, Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { Input, Label } from "../ui/form.tsx";
import { EmptyState, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { createTemplate, useStarters, useTemplates } from "./api.ts";
import { PageMore, PlanningError, PlanningHeader } from "./controls.tsx";
import { planningKeys } from "./keys.ts";

export function TemplatesPage() {
  const [search, setSearch] = useSearchParams();
  const { ownerId, accessToken } = useWorkspaceAccount();
  const q = search.get("q")?.slice(0, 120) ?? "";
  const folder = search.get("folder")?.slice(0, 60) ?? "";
  const list = useTemplates({ q, folder });
  const templates = list.data?.pages.flatMap(({ data }) => data) ?? [];
  return (
    <div className="grid min-w-0 gap-4">
      <PlanningHeader
        title="Workout templates"
        description="Save your exercise order and default sets for repeat sessions."
      >
        <Button asChild>
          <Link to="/app/templates/new">
            <Plus aria-hidden="true" /> New template
          </Link>
        </Button>
      </PlanningHeader>
      <Card className="py-4">
        <form
          key={search.toString()}
          className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const next = new URLSearchParams();
            for (const key of ["q", "folder"] as const) {
              const value = String(data.get(key) ?? "").trim();
              if (value) next.set(key, value);
            }
            setSearch(next);
          }}
        >
          <Label>
            Search templates{" "}
            <Input className="mt-1" type="search" name="q" defaultValue={q} maxLength={120} />
          </Label>
          <Label>
            Folder <Input className="mt-1" name="folder" defaultValue={folder} maxLength={60} />
          </Label>
          <Button type="submit" variant="secondary">
            Apply filters
          </Button>
        </form>
      </Card>
      {list.isPending ? (
        <LoadingState />
      ) : list.isError && !list.data ? (
        <PlanningError error={list.error} retry={() => void list.refetch()} />
      ) : (
        <div className="grid gap-3">
          {templates.length ? (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {templates.map((item) => (
                <li key={item.id} className="min-w-0">
                  <Card className="h-full space-y-3">
                    <div className="flex items-center gap-2 text-sm text-muted">
                      <ClipboardList className="size-4 shrink-0 text-accent" aria-hidden="true" />
                      <span className="wrap-anywhere">{item.folder || "No folder"}</span>
                    </div>
                    <CardTitle className="wrap-anywhere">
                      <Link to={`/app/templates/${item.id}`} className="rounded hover:text-accent">
                        {item.name}
                      </Link>
                    </CardTitle>
                    <p className="text-sm text-muted">
                      {item.exercises.length}{" "}
                      {item.exercises.length === 1 ? "exercise" : "exercises"} ·{" "}
                      {item.exercises.reduce((sum, exercise) => sum + exercise.sets.length, 0)} sets
                    </p>
                    {item.exercises.some(({ available }) => !available) && (
                      <p className="text-sm text-error">Contains unavailable exercises</p>
                    )}
                    <Link
                      to={`/app/templates/${item.id}`}
                      aria-label={`Open template ${item.name}`}
                      className="inline-flex min-h-10 items-center gap-2 rounded text-sm font-semibold text-accent hover:underline"
                    >
                      Open template <ArrowUpRight className="size-4" aria-hidden="true" />
                    </Link>
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Layers}
              title={q || folder ? "No matching templates" : "No saved templates"}
              description={
                q || folder
                  ? "Try a different name or folder."
                  : "Create your own routine or copy a starter below."
              }
            />
          )}
          <PageMore
            more={list.hasNextPage}
            failed={list.isFetchNextPageError}
            pending={list.isFetchingNextPage}
            load={() => void list.fetchNextPage()}
          />
        </div>
      )}
      <StarterList ownerId={ownerId} accessToken={accessToken} />
    </div>
  );
}

function StarterList({ ownerId, accessToken }: { ownerId: string; accessToken: string }) {
  const starters = useStarters();
  const query = useQueryClient();
  const copy = useMutation({
    mutationFn: (starterKey: NonNullable<typeof starters.data>[number]["key"]) =>
      createTemplate(accessToken, { starterKey }),
    onSuccess: () => {
      void query.invalidateQueries({ queryKey: planningKeys.templates(ownerId) });
    },
  });
  return (
    <Card aria-label="Starter routines" className="space-y-3">
      <CardTitle>Starter routines</CardTitle>
      <p className="text-sm text-muted">
        Copy a routine to customize its exercises and default sets.
      </p>
      {starters.isPending ? (
        <LoadingState />
      ) : starters.isError ? (
        <PlanningError error={starters.error} retry={() => void starters.refetch()} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {starters.data.map((starter) => (
            <li
              key={starter.key}
              className="grid content-start gap-2 rounded-lg border border-border bg-surface p-4"
            >
              <h3 className="font-semibold">{starter.name}</h3>
              <p className="text-xs text-muted">
                {starter.available
                  ? starter.exercises.map(({ name }) => name).join(" · ")
                  : "The required catalog exercises are unavailable."}
              </p>
              <Button
                className="w-fit"
                variant="secondary"
                aria-label={`Copy starter ${starter.name}`}
                disabled={!starter.available || copy.isPending}
                onClick={() => copy.mutate(starter.key)}
              >
                {copy.isPending && copy.variables === starter.key ? "Copying…" : "Copy starter"}
              </Button>
            </li>
          ))}
        </ul>
      )}
      {copy.isError && <PlanningError error={copy.error} />}
      {copy.isSuccess && (
        <p role="status" className="text-sm text-muted">
          Saved{" "}
          <Link
            className="font-semibold text-accent underline"
            to={`/app/templates/${copy.data.id}`}
          >
            {copy.data.name}
          </Link>
        </p>
      )}
    </Card>
  );
}
