import {
  starterPlansResponseSchema,
  userPlanResponseSchema,
  userPlansResponseSchema,
} from "@repmetrics/shared";
import type { PlanCategory, StarterPlan, UserPlan, WeekDay } from "@repmetrics/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarCheck, Check, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { getAuthErrorMessage, request } from "../auth/api.ts";
import { difficultyLabels } from "../exercises/labels.ts";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { cn } from "../ui/classes.ts";
import { Input, Label } from "../ui/form.tsx";
import { EmptyState, ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

const planKeys = {
  starters: (ownerId: string) => ["plans", ownerId, "starters"] as const,
  mine: (ownerId: string) => ["plans", ownerId, "mine"] as const,
  detail: (ownerId: string, id: string) => ["plans", ownerId, "detail", id] as const,
};

const dayLabels: Record<WeekDay, string> = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

const categoryTabs: { id: "all" | PlanCategory; label: string }[] = [
  { id: "all", label: "All plans (18)" },
  { id: "home", label: "Home (5)" },
  { id: "gym", label: "Gym (7)" },
  { id: "yoga", label: "Yoga (6)" },
];

export function PlansExplorerPage() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const [category, setCategory] = useState<"all" | PlanCategory>("all");
  const client = useQueryClient();
  const navigate = useNavigate();

  const starters = useQuery({
    queryKey: planKeys.starters(ownerId),
    queryFn: async ({ signal }) => {
      const response = await request("/plans/starters", { headers: bearer(accessToken), signal });
      return starterPlansResponseSchema.parse(await response.json()).data;
    },
    staleTime: 60_000,
  });

  const mine = useQuery({
    queryKey: planKeys.mine(ownerId),
    queryFn: async ({ signal }) => {
      const response = await request("/plans", { headers: bearer(accessToken), signal });
      return userPlansResponseSchema.parse(await response.json()).data;
    },
  });

  const copy = useMutation({
    mutationFn: async (starter: StarterPlan) => {
      const response = await request("/plans", {
        method: "POST",
        headers: { ...bearer(accessToken), "Content-Type": "application/json" },
        body: JSON.stringify({ starterKey: starter.planKey }),
      });
      return userPlanResponseSchema.parse(await response.json()).data;
    },
    onSuccess: (created) => {
      void client.invalidateQueries({ queryKey: planKeys.mine(ownerId) });
      client.setQueryData(planKeys.detail(ownerId, created.id), created);
      navigate(`/app/plans/${created.id}`);
    },
  });

  const filteredStarters = (starters.data ?? []).filter(
    (item) => category === "all" || item.category === category,
  );

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-5">
        <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
          <CalendarCheck className="size-3.5" aria-hidden="true" /> Training Plans
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          Structured Weekly Programs
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Choose a Home, Gym, or Yoga starter plan, copy it into your workspace, customize the
          weekly schedule, and track your progress.
        </p>
      </header>

      {copy.isError && <ErrorNotice>{getAuthErrorMessage(copy.error)}</ErrorNotice>}

      <section aria-labelledby="my-plans-heading" className="space-y-3">
        <h2 id="my-plans-heading" className="text-xl font-semibold tracking-tight">
          My active plans
        </h2>
        {mine.isPending && <LoadingState />}
        {mine.isError && <ErrorNotice>{getAuthErrorMessage(mine.error)}</ErrorNotice>}
        {mine.isSuccess && !mine.data.length && (
          <EmptyState
            icon={CalendarCheck}
            title="No plans added yet"
            description="Copy any starter plan below to customize your weekly schedule."
          />
        )}
        {mine.data && mine.data.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {mine.data.map((plan) => (
              <Link
                key={plan.id}
                to={`/app/plans/${plan.id}`}
                className="flex flex-col rounded-xl border border-accent/40 bg-card p-4 hover:border-accent hover:bg-surface"
              >
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="rounded bg-selected px-2 py-0.5 font-medium text-accent uppercase">
                    {plan.category}
                  </span>
                  <span>
                    {plan.completedDays}/{plan.schedule.length} days complete
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-ink">{plan.name}</h3>
                <p className="mt-1 text-xs text-muted">{plan.equipmentSummary}</p>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="starter-plans-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="starter-plans-heading" className="text-xl font-semibold tracking-tight">
            Starter plans
          </h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Plan category">
            {categoryTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={category === tab.id}
                onClick={() => setCategory(tab.id)}
                className={cn(
                  "min-h-9 rounded-md border px-3 text-xs font-medium",
                  category === tab.id
                    ? "border-accent bg-selected text-accent"
                    : "border-border bg-card text-muted hover:text-ink",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {starters.isPending && <LoadingState />}
        {starters.isError && <ErrorNotice>{getAuthErrorMessage(starters.error)}</ErrorNotice>}
        {starters.data && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredStarters.map((starter) => (
              <article
                key={starter.planKey}
                className="flex h-full flex-col rounded-xl border border-border bg-card p-5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded bg-selected px-2 py-0.5 font-medium text-accent uppercase">
                    {starter.category}
                  </span>
                  <span className="text-muted">
                    {starter.daysPerWeek} days/wk · {difficultyLabels[starter.difficulty]}
                  </span>
                </div>
                <h3 className="mt-3 text-lg font-semibold tracking-tight text-ink">
                  {starter.name}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{starter.description}</p>
                <p className="mt-3 text-xs text-muted">
                  <strong className="font-medium text-ink">Equipment:</strong>{" "}
                  {starter.equipmentSummary}
                </p>
                <div className="mt-3 mb-5 flex flex-wrap gap-1.5 text-[11px] text-muted">
                  {starter.schedule.map((item, idx) => (
                    <span
                      key={`${item.day}-${idx}`}
                      className="rounded border border-border bg-surface px-2 py-0.5"
                    >
                      {dayLabels[item.day]}: {item.title}
                    </span>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={copy.isPending}
                  className="mt-auto"
                  onClick={() => copy.mutate(starter)}
                >
                  <Plus className="size-4" aria-hidden="true" /> Add to my plans
                </Button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export function PlanDetailPage() {
  const { planId = "" } = useParams();
  const { ownerId, accessToken } = useWorkspaceAccount();
  const client = useQueryClient();
  const navigate = useNavigate();

  const query = useQuery({
    queryKey: planKeys.detail(ownerId, planId),
    queryFn: async ({ signal }) => {
      const response = await request(`/plans/${encodeURIComponent(planId)}`, {
        headers: bearer(accessToken),
        signal,
      });
      return userPlanResponseSchema.parse(await response.json()).data;
    },
  });

  const patch = useMutation({
    mutationFn: async (body: { name?: string; schedule?: UserPlan["schedule"] }) => {
      const response = await request(`/plans/${encodeURIComponent(planId)}`, {
        method: "PATCH",
        headers: { ...bearer(accessToken), "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      return userPlanResponseSchema.parse(await response.json()).data;
    },
    onSuccess: (updated) => {
      client.setQueryData(planKeys.detail(ownerId, updated.id), updated);
      void client.invalidateQueries({ queryKey: planKeys.mine(ownerId) });
    },
  });

  const remove = useMutation({
    mutationFn: async () => {
      await request(`/plans/${encodeURIComponent(planId)}`, {
        method: "DELETE",
        headers: bearer(accessToken),
      });
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: planKeys.mine(ownerId) });
      navigate("/app/plans", { replace: true });
    },
  });

  if (query.isPending) return <LoadingState />;
  if (query.isError)
    return (
      <div className="space-y-3">
        <ErrorNotice>{getAuthErrorMessage(query.error)}</ErrorNotice>
        <Button asChild variant="secondary">
          <Link to="/app/plans">Back to plans</Link>
        </Button>
      </div>
    );

  const plan = query.data;
  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-5">
        <Link
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"
          to="/app/plans"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to training plans
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider text-accent uppercase">
              {plan.category} · {difficultyLabels[plan.difficulty]}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight">{plan.name}</h1>
            <p className="mt-1 text-sm text-muted">{plan.description}</p>
          </div>
          <Button
            type="button"
            variant="quiet"
            disabled={remove.isPending}
            onClick={() => remove.mutate()}
          >
            <Trash2 className="size-4" aria-hidden="true" /> Delete plan
          </Button>
        </div>
      </header>

      <Card>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const name = new FormData(event.currentTarget).get("name");
            if (typeof name === "string" && name.trim().length >= 2) {
              patch.mutate({ name: name.trim() });
            }
          }}
        >
          <Label htmlFor="plan-name">Rename plan</Label>
          <div className="mt-2 flex flex-wrap gap-2 sm:flex-nowrap">
            <Input id="plan-name" name="name" defaultValue={plan.name} maxLength={100} />
            <Button type="submit" variant="secondary" disabled={patch.isPending}>
              Save name
            </Button>
          </div>
        </form>
      </Card>

      {(patch.isError || remove.isError) && (
        <ErrorNotice>{getAuthErrorMessage(patch.error ?? remove.error)}</ErrorNotice>
      )}

      <Card className="space-y-3">
        <CardTitle>
          Weekly schedule ({plan.completedDays}/{plan.schedule.length} complete)
        </CardTitle>
        <ul className="space-y-2.5">
          {plan.schedule.map((item, idx) => (
            <li
              key={`${item.day}-${idx}`}
              className={cn(
                "flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5",
                item.completed ? "border-accent/50 bg-selected/50" : "border-border bg-surface",
              )}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">
                  <span className="mr-2 text-xs font-bold text-accent uppercase">
                    {dayLabels[item.day]}
                  </span>
                  {item.title}
                </p>
                {item.routineKey && (
                  <Link
                    to={`/app/yoga/routines/${item.routineKey}`}
                    className="mt-1 inline-block text-xs text-accent underline-offset-4 hover:underline"
                  >
                    Open yoga routine →
                  </Link>
                )}
                {item.exerciseKeys?.length ? (
                  <p className="mt-1 text-xs text-muted">
                    {item.exerciseKeys.length} exercises scheduled
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                variant={item.completed ? "primary" : "secondary"}
                disabled={patch.isPending}
                onClick={() => {
                  const next = plan.schedule.map((entry, i) =>
                    i === idx ? { ...entry, completed: !entry.completed } : entry,
                  );
                  patch.mutate({ schedule: next });
                }}
              >
                <Check className="size-4" aria-hidden="true" />{" "}
                {item.completed ? "Completed" : "Mark done"}
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
