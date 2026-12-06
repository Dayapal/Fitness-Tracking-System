import { goalInputSchema, goalTypes } from "@repmetrics/shared/planning";
import type { Goal, GoalInput } from "@repmetrics/shared/planning";
import type { ExerciseDto } from "@repmetrics/shared";
import { loadGramsFrom } from "@repmetrics/shared/workouts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { loadUnit, volumeUnit } from "../analytics/presentation.ts";
import { dateLabel, localDay, shiftDay } from "../analytics/range.tsx";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { Input, Label, NativeSelect } from "../ui/form.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { ExercisePicker } from "../workouts/picker.tsx";
import { createGoal, deleteGoal, updateGoal, useGoal } from "./api.ts";
import { PlanningError, PlanningHeader, RemoveAction } from "./controls.tsx";
import { GoalProgress, goalLabels } from "./goal-progress.tsx";
import { planningKeys } from "./keys.ts";

function windowFor(type: Goal["type"], timezone: string) {
  const today = localDay(timezone);
  if (type === "weeklyWorkouts") {
    const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
    return {
      from: shiftDay(today, -((weekday + 6) % 7)),
      through: shiftDay(today, 6 - ((weekday + 6) % 7)),
    };
  }
  if (type === "monthlyVolume") {
    const from = `${today.slice(0, 7)}-01`;
    const date = new Date(`${from}T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + 1, 0);
    return { from, through: date.toISOString().slice(0, 10) };
  }
  return { from: today, through: shiftDay(today, 29) };
}

export function GoalEditorPage() {
  const { goalId } = useParams();
  const result = useGoal(goalId);
  return (
    <div className="grid min-w-0 gap-4">
      <Link
        to="/app/goals"
        className="inline-flex w-fit min-h-10 items-center gap-2 rounded text-sm font-semibold text-accent"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Goals
      </Link>
      {goalId ? (
        result.isPending ? (
          <LoadingState />
        ) : result.isError ? (
          <PlanningError error={result.error} retry={() => void result.refetch()} />
        ) : (
          <ManageGoal key={goalId} goal={result.data} />
        )
      ) : (
        <NewGoal />
      )}
    </div>
  );
}

function NewGoal() {
  const {
    ownerId,
    accessToken,
    preferences: { timezone, units },
  } = useWorkspaceAccount();
  const query = useQueryClient();
  const navigate = useNavigate();
  const [type, setType] = useState<Goal["type"]>("weeklyWorkouts");
  const [range, setRange] = useState(() => windowFor(type, timezone));
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [exercise, setExercise] = useState<ExerciseDto>();
  const [error, setError] = useState<string>();
  const inGrams =
    type === "exerciseStrength" || type === "exerciseWeight" || type === "monthlyVolume";
  const targetUnit =
    type === "monthlyVolume"
      ? volumeUnit(units)
      : inGrams
        ? loadUnit(units)
        : type === "weeklyWorkouts"
          ? "workouts"
          : type === "consistencyDays"
            ? "days"
            : "reps";
  const save = useMutation({
    mutationFn: (input: GoalInput) => createGoal(accessToken, input),
    onSuccess: ({ id }) => {
      void query.invalidateQueries({ queryKey: planningKeys.evidence(ownerId) });
      navigate(`/app/goals/${id}`, { replace: true });
    },
  });

  return (
    <>
      <PlanningHeader
        title="New goal"
        description="Choose a target and the dates that count toward it."
      />
      <Card className="max-w-3xl">
        <form
          className="grid min-w-0 items-start gap-4 sm:grid-cols-2"
          onSubmit={(event) => {
            event.preventDefault();
            setError(undefined);
            if (!Number.isFinite(Date.parse(`${range.through}T00:00:00Z`))) {
              setError("Choose a valid through date.");
              return;
            }
            const result = goalInputSchema.safeParse({
              name: title,
              type,
              target: inGrams ? loadGramsFrom(Number(target), units) : Number(target),
              windowStart: range.from,
              windowEndExclusive: shiftDay(range.through, 1),
              ...(exercise ? { exerciseId: exercise.id } : {}),
            });
            if (!result.success) {
              setError(result.error.issues[0]?.message ?? "Check your goal fields.");
              return;
            }
            save.mutate(result.data);
          }}
        >
          <Label>
            Goal name{" "}
            <Input
              className="mt-1"
              maxLength={120}
              value={title}
              required
              onChange={(event) => setTitle(event.target.value)}
            />
          </Label>
          <Label>
            Goal type{" "}
            <NativeSelect
              className="mt-1"
              value={type}
              onChange={(event) => {
                const next =
                  goalTypes.find((value) => value === event.target.value) ?? "weeklyWorkouts";
                setType(next);
                setRange(windowFor(next, timezone));
                setExercise(undefined);
                setTarget("");
                setError(undefined);
              }}
            >
              {goalTypes.map((value) => (
                <option key={value} value={value}>
                  {goalLabels[value]}
                </option>
              ))}
            </NativeSelect>
          </Label>
          {type.startsWith("exercise") && (
            <div className="grid gap-2 rounded-md border border-border bg-surface p-3 sm:col-span-2">
              <strong className="text-sm">Exercise</strong>
              {exercise && <p className="text-sm text-muted">{exercise.name}</p>}
              <div className="w-fit">
                <ExercisePicker
                  disabled={false}
                  onPick={(picked) => {
                    if (
                      type === "exerciseReps"
                        ? picked.measurementType === "timed"
                        : picked.measurementType !== "weighted"
                    ) {
                      setError("Choose an exercise with a suitable measurement for this goal.");
                      return;
                    }
                    setError(undefined);
                    setExercise(picked);
                  }}
                />
              </div>
            </div>
          )}
          <Label>
            Target ({targetUnit}){" "}
            <Input
              type="number"
              className="mt-1"
              step={inGrams ? "any" : 1}
              min={inGrams ? 0.001 : 1}
              required
              value={target}
              onChange={(event) => setTarget(event.target.value)}
            />
          </Label>
          <div className="grid gap-1 text-sm text-muted sm:self-center">
            <p>
              Time zone <strong className="text-ink">{timezone.replaceAll("_", " ")}</strong>
            </p>
            {type === "weeklyWorkouts" && <p>Use a full Monday–Sunday week.</p>}
            {type === "monthlyVolume" && <p>Use the full calendar month.</p>}
          </div>
          <Label>
            From date{" "}
            <Input
              type="date"
              className="mt-1"
              required
              value={range.from}
              onChange={(event) => setRange({ ...range, from: event.target.value })}
            />
          </Label>
          <Label>
            Through date{" "}
            <Input
              type="date"
              className="mt-1"
              required
              value={range.through}
              onChange={(event) => setRange({ ...range, through: event.target.value })}
            />
          </Label>
          {error && (
            <div className="sm:col-span-2">
              <ErrorNotice>{error}</ErrorNotice>
            </div>
          )}
          {save.isError && (
            <div className="sm:col-span-2">
              <PlanningError error={save.error} />
            </div>
          )}
          <div className="sm:col-span-2">
            <Button disabled={save.isPending} type="submit">
              {save.isPending ? "Saving…" : "Create goal"}
            </Button>
          </div>
        </form>
      </Card>
    </>
  );
}

function ManageGoal({ goal }: { goal: Goal }) {
  const {
    ownerId,
    accessToken,
    preferences: { units },
  } = useWorkspaceAccount();
  const query = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(goal.name);
  const refresh = () => {
    void query.invalidateQueries({ queryKey: planningKeys.evidence(ownerId) });
  };
  const update = useMutation({
    mutationFn: (input: { name: string } | { archive: true }) =>
      updateGoal(accessToken, goal.id, input),
    onSuccess: (updated) => {
      query.setQueryData([...planningKeys.evidence(ownerId), "goal", goal.id], updated);
      setName(updated.name);
      refresh();
    },
  });
  return (
    <>
      <PlanningHeader
        title="Goal details"
        description={`Reporting from ${dateLabel(goal.windowStart)}.`}
      />
      <Card className="max-w-3xl">
        <GoalProgress goal={goal} units={units} />
      </Card>
      <Card aria-label="Manage goal" className="max-w-3xl space-y-4">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim()) update.mutate({ name: name.trim() });
          }}
        >
          <Label className="w-full max-w-md">
            Goal name{" "}
            <Input
              className="mt-1"
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Label>
          <Button
            type="submit"
            variant="secondary"
            disabled={update.isPending || name.trim() === goal.name}
          >
            Save name
          </Button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          {!goal.archivedAt && (
            <Button
              variant="secondary"
              disabled={update.isPending}
              onClick={() => update.mutate({ archive: true })}
            >
              Archive goal
            </Button>
          )}
          <RemoveAction
            label="Delete goal"
            description="Permanently remove this goal and its achievement."
            remove={() => deleteGoal(accessToken, goal.id)}
            onSuccess={() => {
              refresh();
              navigate("/app/goals");
            }}
          />
        </div>
        {update.isError && <PlanningError error={update.error} />}
        {update.isSuccess && (
          <p role="status" className="text-sm text-muted">
            Goal updated.
          </p>
        )}
      </Card>
    </>
  );
}
