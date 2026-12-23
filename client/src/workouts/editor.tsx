import { useQueryClient } from "@tanstack/react-query";
import { Dumbbell } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { useStore } from "zustand";
import { workoutLimits } from "@repmetrics/shared/workouts";
import type { Workout } from "@repmetrics/shared/workouts";
import { analyticsKey } from "../analytics/keys.ts";
import { planningKeys } from "../planning/keys.ts";
import { getAuthErrorMessage, getRequestErrorCode } from "../auth/api.ts";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { Input, Label } from "../ui/form.tsx";
import { EmptyState, ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { DeleteWorkout } from "./actions.tsx";
import {
  finishWorkout,
  getWorkout,
  patchWorkout,
  useActiveWorkout,
  useWorkout,
  workoutKeys,
} from "./api.ts";
import { createDraftStore, newEntry, workoutPayload } from "./draft.ts";
import { clearWorkoutRecovery } from "./local.ts";
import { ExercisePicker } from "./picker.tsx";
import { ExerciseSets } from "./sets.tsx";
import { RestTimer } from "./timer.tsx";

function WorkoutEditor({ workout }: { workout: Workout }) {
  const { accessToken, ownerId, preferences } = useWorkspaceAccount();
  const client = useQueryClient();
  const navigate = useNavigate();
  const active = workout.status === "draft";
  const [store] = useState(() => createDraftStore(workout, ownerId, preferences.units));
  const draft = useStore(store);
  const { fields } = draft;
  const [saving, setSaving] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef<Promise<boolean> | null>(null);
  const lastAttempt = useRef<number | null>(null);
  const completion = useRef<{ revision: number; key: string } | null>(null);

  const save = useCallback(() => {
    if (inFlight.current) return inFlight.current;
    const { fields, units, revision, sequence, dirty, conflict } = store.getState();
    if (conflict) return Promise.resolve(false);
    if (!dirty) return Promise.resolve(true);
    lastAttempt.current = sequence;
    const payload = workoutPayload(fields, units, workout, revision);
    if ("error" in payload) {
      setError(payload.error);
      return Promise.resolve(false);
    }
    setError(undefined);
    setSaving(true);
    const pending = patchWorkout(accessToken, workout.id, payload.data)
      .then((saved) => {
        store.getState().acknowledge(sequence, saved.revision);
        client.setQueryData(workoutKeys.detail(ownerId, saved.id), saved);
        if (active) client.setQueryData(workoutKeys.active(ownerId), saved);
        else {
          void client.invalidateQueries({ queryKey: workoutKeys.history(ownerId) });
          void client.invalidateQueries({ queryKey: workoutKeys.performance(ownerId) });
          void client.invalidateQueries({ queryKey: analyticsKey(ownerId) });
          void client.invalidateQueries({ queryKey: planningKeys.evidence(ownerId) });
        }
        return true;
      })
      .catch((error) => {
        if (getRequestErrorCode(error) === "WORKOUT_CONFLICT") store.getState().flagConflict();
        setError(getAuthErrorMessage(error));
        return false;
      })
      .finally(() => {
        inFlight.current = null;
        setSaving(false);
      });
    inFlight.current = pending;
    return pending;
  }, [accessToken, active, client, ownerId, store, workout]);

  useEffect(() => {
    if (
      !active ||
      !draft.dirty ||
      draft.conflict ||
      saving ||
      working ||
      lastAttempt.current === draft.sequence
    )
      return;
    const timeout = setTimeout(() => void save(), 650);
    return () => clearTimeout(timeout);
  }, [active, draft.conflict, draft.dirty, draft.sequence, save, saving, working]);

  useEffect(() => {
    if (!active) return;
    const reconnect = () => void save();
    window.addEventListener("online", reconnect);
    return () => window.removeEventListener("online", reconnect);
  }, [active, save]);

  function edit(recipe: Parameters<typeof draft.edit>[0]) {
    setError(undefined);
    draft.edit(recipe);
  }

  async function resolveConflict(keepEdits: boolean) {
    setWorking(true);
    setError(undefined);
    try {
      const latest = await getWorkout(accessToken, workout.id);
      if (active && latest.status !== "draft") {
        if (keepEdits) {
          setError("This workout was already finished. Load its saved version to open it.");
          return;
        }
        clearWorkoutRecovery(ownerId, workout.id);
        client.setQueryData(workoutKeys.active(ownerId), null);
        navigate(`/app/workouts/${latest.id}`, { replace: true });
        return;
      }
      client.setQueryData(workoutKeys.detail(ownerId, latest.id), latest);
      if (active) client.setQueryData(workoutKeys.active(ownerId), latest);
      draft.resolve(latest, keepEdits);
    } catch (error) {
      setError(getAuthErrorMessage(error));
    } finally {
      setWorking(false);
    }
  }

  async function finish() {
    setWorking(true);
    setError(undefined);
    try {
      if (!(await save())) return;
      if (store.getState().dirty && !(await save())) return;
      const { revision } = store.getState();
      if (completion.current?.revision !== revision)
        completion.current = { revision, key: crypto.randomUUID() };
      const saved = await finishWorkout(accessToken, workout.id, revision, completion.current.key);
      clearWorkoutRecovery(ownerId, workout.id);
      client.setQueryData(workoutKeys.detail(ownerId, saved.id), saved);
      client.setQueryData(workoutKeys.active(ownerId), null);
      void client.invalidateQueries({ queryKey: workoutKeys.history(ownerId) });
      void client.invalidateQueries({ queryKey: workoutKeys.performance(ownerId) });
      void client.invalidateQueries({ queryKey: analyticsKey(ownerId) });
      void client.invalidateQueries({ queryKey: planningKeys.evidence(ownerId) });
      navigate(`/app/workouts/${saved.id}`, { replace: true });
    } catch (error) {
      if (getRequestErrorCode(error) === "WORKOUT_CONFLICT") store.getState().flagConflict();
      setError(getAuthErrorMessage(error));
    } finally {
      setWorking(false);
    }
  }

  const totalSets = fields.exercises.reduce((count, entry) => count + entry.sets.length, 0);
  const canFinish = fields.exercises.some((entry) => entry.sets.some((set) => set.completed));
  const locked = working || draft.conflict || (!active && saving);
  const saveLabel = saving ? "Saving…" : active ? "Save draft" : "Save changes";

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {active ? "Active workout" : "Edit workout"}
          </h1>
          {active && (
            <p className="mt-2 text-sm text-muted" role="status">
              {saving ? "Saving draft…" : draft.dirty ? "Draft changes pending" : "Draft saved"}
            </p>
          )}
        </div>
        <DeleteWorkout
          draft={active}
          id={workout.id}
          revision={draft.revision}
          disabled={locked || saving}
        />
      </header>
      {draft.conflict && (
        <Card aria-label="Draft conflict" className="space-y-3">
          <ErrorNotice>
            A newer version was saved. Load it or apply your pending edits to that version.
          </ErrorNotice>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={working}
              onClick={() => void resolveConflict(false)}
            >
              Load saved version
            </Button>
            <Button disabled={working} onClick={() => void resolveConflict(true)}>
              Keep my edits
            </Button>
          </div>
        </Card>
      )}
      {error && <ErrorNotice>{error}</ErrorNotice>}
      <Card aria-label="Workout information" className="space-y-4">
        <div>
          <Label htmlFor="workout-title">Workout title</Label>
          <Input
            id="workout-title"
            className="mt-2"
            value={fields.title}
            maxLength={120}
            disabled={locked}
            onChange={(event) => edit((value) => ({ ...value, title: event.target.value }))}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="workout-started">Started (device time)</Label>
            <Input
              id="workout-started"
              type="datetime-local"
              step={1}
              className="mt-2"
              value={fields.startedAt}
              disabled={locked}
              onChange={(event) => edit((value) => ({ ...value, startedAt: event.target.value }))}
            />
          </div>
          {!active && (
            <div>
              <Label htmlFor="workout-finished">Finished (device time)</Label>
              <Input
                id="workout-finished"
                type="datetime-local"
                step={1}
                className="mt-2"
                value={fields.completedAt}
                disabled={locked}
                onChange={(event) =>
                  edit((value) => ({ ...value, completedAt: event.target.value }))
                }
              />
            </div>
          )}
        </div>
        <div>
          <Label htmlFor="workout-notes">Workout notes</Label>
          <textarea
            id="workout-notes"
            maxLength={2000}
            value={fields.notes}
            disabled={locked}
            onChange={(event) => edit((value) => ({ ...value, notes: event.target.value }))}
            className="mt-2 min-h-20 w-full rounded-md border border-control bg-surface p-3 text-sm text-ink disabled:opacity-60"
          />
        </div>
      </Card>
      {active && <RestTimer deadline={draft.timerEndsAt} onChange={draft.setTimer} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Exercises</h2>
        <div className="flex flex-wrap items-center gap-2">
          {active && fields.exercises.length > 0 && (
            <Button asChild variant="secondary">
              <Link to="/app/workouts/active/guided">Guided mode</Link>
            </Button>
          )}
          <ExercisePicker
            disabled={
              locked ||
              fields.exercises.length >= workoutLimits.exercises ||
              totalSets >= workoutLimits.sets
            }
            onPick={(exercise) =>
              edit((value) => ({ ...value, exercises: [...value.exercises, newEntry(exercise)] }))
            }
          />
        </div>
      </div>
      {fields.exercises.length === 0 && (
        <EmptyState
          icon={Dumbbell}
          title="No exercises added"
          description="Choose an exercise to start logging sets."
        />
      )}
      {fields.exercises.map((entry) => (
        <ExerciseSets
          key={entry.entryId}
          entry={entry}
          units={draft.units}
          locked={locked}
          active={active}
          capped={totalSets >= workoutLimits.sets}
          onRest={(seconds) => draft.setTimer(Date.now() + seconds * 1000)}
          onRemove={() =>
            edit((value) => ({
              ...value,
              exercises: value.exercises.filter(({ entryId }) => entryId !== entry.entryId),
            }))
          }
          onChange={(recipe) =>
            edit((value) => ({
              ...value,
              exercises: value.exercises.map((next) =>
                next.entryId === entry.entryId ? recipe(next) : next,
              ),
            }))
          }
        />
      ))}
      <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-border bg-page py-3">
        <Button
          variant={active ? "secondary" : "primary"}
          disabled={locked || saving || !draft.dirty}
          onClick={() =>
            void save().then((ok) => {
              if (ok && !active) navigate(`/app/workouts/${workout.id}`, { replace: true });
            })
          }
        >
          {saveLabel}
        </Button>
        {active ? (
          <Button disabled={locked || !canFinish} onClick={() => void finish()}>
            {working ? "Finishing…" : "Finish workout"}
          </Button>
        ) : (
          <Button asChild variant="quiet">
            <Link to={`/app/workouts/${workout.id}`}>Cancel</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

export function ActiveWorkoutPage() {
  const active = useActiveWorkout();
  if (active.isPending) return <LoadingState />;
  if (active.isError)
    return (
      <div className="space-y-3">
        <ErrorNotice>{getAuthErrorMessage(active.error)}</ErrorNotice>
        <Button variant="secondary" onClick={() => void active.refetch()}>
          Try again
        </Button>
      </div>
    );
  if (!active.data)
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-semibold">Active workout</h1>
        <EmptyState
          icon={Dumbbell}
          title="No active workout"
          description="Start a draft to log your training."
        />
        <Button asChild>
          <Link to="/app/workouts/start">Start workout</Link>
        </Button>
      </div>
    );
  return <WorkoutEditor key={active.data.id} workout={active.data} />;
}

export function EditWorkoutPage() {
  const { workoutId = "" } = useParams();
  const query = useWorkout(workoutId);
  if (query.isPending) return <LoadingState />;
  if (query.isError)
    return (
      <div className="space-y-3">
        <ErrorNotice>{getAuthErrorMessage(query.error)}</ErrorNotice>
        <Button asChild>
          <Link to="/app/workouts">Back to workouts</Link>
        </Button>
      </div>
    );
  if (query.data.status === "draft") return <Navigate to="/app/workouts/active" replace />;
  return <WorkoutEditor key={query.data.id} workout={query.data} />;
}
