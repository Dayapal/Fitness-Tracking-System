import { getRecommendedPrescription } from "@repmetrics/shared";
import { loadGramsFrom, loadGramsTo, workoutSetIssue } from "@repmetrics/shared/workouts";
import type { Workout, WorkoutExercise, WorkoutSet } from "@repmetrics/shared/workouts";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flag,
  Pause,
  Play,
  Timer,
  Video,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { analyticsKey } from "../analytics/keys.ts";
import { getAuthErrorMessage } from "../auth/api.ts";
import { useExercise } from "../exercises/scope.tsx";
import { ExerciseMediaGallery } from "../learning/media.tsx";
import { ExerciseVideoPlayer, YouTubeActionButton } from "../learning/video.tsx";
import { planningKeys } from "../planning/keys.ts";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { cn } from "../ui/classes.ts";
import { Input, NativeSelect } from "../ui/form.tsx";
import { EmptyState, ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { finishWorkout, patchWorkout, useActiveWorkout, workoutKeys } from "./api.ts";
import { clearWorkoutRecovery } from "./local.ts";

function formatClock(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function GuidedExerciseMedia({ exerciseId }: { exerciseId: string }) {
  const query = useExercise(exerciseId);
  const [showVideo, setShowVideo] = useState(false);

  if (query.isPending) return <LoadingState />;
  if (query.isError || !query.data) return null;
  const entry = query.data;
  const prescription = getRecommendedPrescription(entry);

  return (
    <div className="space-y-4">
      <ExerciseMediaGallery entry={entry} />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => setShowVideo((value) => !value)}
          aria-expanded={showVideo}
        >
          <Video className="size-4" aria-hidden="true" />{" "}
          {showVideo ? "Hide video & cues" : "Show video & form cues"}
        </Button>
        <YouTubeActionButton
          exerciseName={entry.name}
          videoUrl={entry.videos?.[0]?.verified ? entry.videos[0].sourceUrl : undefined}
          verified={entry.videos?.[0]?.verified}
          library={entry.library}
          sanskritName={entry.sanskritName}
          movementPattern={entry.movementPattern}
          equipment={entry.equipment}
        />
        <span className="ml-auto rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-muted">
          Suggested: <strong className="text-ink">{prescription.sets}</strong> ·{" "}
          <strong className="text-ink">{prescription.target}</strong>
        </span>
      </div>
      {showVideo && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ExerciseVideoPlayer
            videos={entry.videos}
            exerciseName={entry.name}
            library={entry.library}
            sanskritName={entry.sanskritName}
            movementPattern={entry.movementPattern}
            equipment={entry.equipment}
          />
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="text-sm font-semibold text-ink">Step-by-step cues</h3>
            <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm text-muted marker:text-accent">
              {entry.instructions.map((step, index) => (
                <li key={`${index}-${step}`}>{step}</li>
              ))}
            </ol>
            {entry.breathing && (
              <p className="mt-3 text-xs text-accent">
                <strong>Breathing:</strong> {entry.breathing}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function GuidedPlayer({ initial }: { initial: Workout }) {
  const { accessToken, ownerId, preferences } = useWorkspaceAccount();
  const unit = preferences.units;
  const unitLabel = unit === "metric" ? "kg" : "lb";
  const client = useQueryClient();
  const navigate = useNavigate();

  const [workout, setWorkout] = useState<Workout>(initial);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [sessionPaused, setSessionPaused] = useState(false);

  const [restRemaining, setRestRemaining] = useState(0);
  const [restPaused, setRestPaused] = useState(false);

  useEffect(() => {
    if (restRemaining <= 0 || restPaused || sessionPaused) return;
    const timer = window.setInterval(() => {
      setRestRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [restRemaining, restPaused, sessionPaused]);

  const exercises = workout.exercises;
  const current: WorkoutExercise | undefined = exercises[index];
  const totalSets = exercises.reduce((sum, item) => sum + item.sets.length, 0);
  const doneSets = exercises.reduce(
    (sum, item) => sum + item.sets.filter((set) => set.completed).length,
    0,
  );
  const progressPct = totalSets ? Math.round((doneSets / totalSets) * 100) : 0;

  async function persistExercises(nextExercises: WorkoutExercise[]) {
    setError(undefined);
    setBusy(true);
    try {
      const saved = await patchWorkout(accessToken, workout.id, {
        revision: workout.revision,
        exercises: nextExercises.map(({ entryId, exerciseId, sets }) => ({
          entryId,
          exerciseId,
          sets,
        })),
      });
      setWorkout(saved);
      client.setQueryData(workoutKeys.active(ownerId), saved);
      client.setQueryData(workoutKeys.detail(ownerId, saved.id), saved);
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function updateSet(setId: string, updater: (set: WorkoutSet) => WorkoutSet, startRest = false) {
    if (!current) return;
    const nextExercises = workout.exercises.map((entry) =>
      entry.entryId !== current.entryId
        ? entry
        : {
            ...entry,
            sets: entry.sets.map((set) => (set.setId === setId ? updater(set) : set)),
          },
    );
    const updatedSet = nextExercises
      .find((entry) => entry.entryId === current.entryId)
      ?.sets.find((set) => set.setId === setId);
    if (updatedSet?.completed) {
      const issue = workoutSetIssue(updatedSet, current.snapshot.measurementType);
      if (issue) {
        setError(issue);
        return;
      }
      if (startRest) {
        setRestRemaining(updatedSet.restSeconds ?? 90);
        setRestPaused(false);
      }
    }
    void persistExercises(nextExercises);
  }

  async function completeSession() {
    setError(undefined);
    setBusy(true);
    try {
      const finished = await finishWorkout(
        accessToken,
        workout.id,
        workout.revision,
        crypto.randomUUID(),
      );
      clearWorkoutRecovery(ownerId, workout.id);
      client.setQueryData(workoutKeys.active(ownerId), null);
      client.setQueryData(workoutKeys.detail(ownerId, finished.id), finished);
      void client.invalidateQueries({ queryKey: workoutKeys.history(ownerId) });
      void client.invalidateQueries({ queryKey: workoutKeys.performance(ownerId) });
      void client.invalidateQueries({ queryKey: analyticsKey(ownerId) });
      void client.invalidateQueries({ queryKey: planningKeys.evidence(ownerId) });
      navigate(`/app/workouts/${finished.id}`, { replace: true });
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!current) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Dumbbell}
          title="No exercises in this workout yet"
          description="Add exercises in the workout editor before launching Guided Training Mode."
        />
        <Button asChild>
          <Link to="/app/workouts/active">Open workout editor</Link>
        </Button>
      </div>
    );
  }

  const measurement = current.snapshot.measurementType;

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-24">
      <header className="space-y-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/app/workouts/active"
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Exit to editor
          </Link>
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-accent">
            Exercise {index + 1} of {exercises.length} · {doneSets}/{totalSets} sets done
            <Button
              type="button"
              variant="secondary"
              className="min-h-8 px-2.5 text-xs"
              onClick={() => setSessionPaused((value) => !value)}
            >
              {sessionPaused ? (
                <>
                  <Play className="size-3.5" aria-hidden="true" /> Resume
                </>
              ) : (
                <>
                  <Pause className="size-3.5" aria-hidden="true" /> Pause
                </>
              )}
            </Button>
          </span>
        </div>
        {sessionPaused && (
          <div
            role="status"
            className="rounded-lg border border-accent/40 bg-selected/60 px-3 py-2 text-xs font-medium text-accent"
          >
            Workout paused — timers are held until you resume.
          </div>
        )}
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-surface"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Workout progress"
        >
          <div className="h-full bg-accent transition-all" style={{ width: `${progressPct}%` }} />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {current.snapshot.name}
        </h1>
      </header>

      {error && <ErrorNotice>{error}</ErrorNotice>}

      <GuidedExerciseMedia key={current.exerciseId} exerciseId={current.exerciseId} />

      <Card aria-label="Rest timer" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Timer className="size-5 text-accent" aria-hidden="true" />
          <span className="text-sm font-semibold">Rest timer</span>
          <span className="text-lg font-bold tabular-nums" role="timer">
            {restRemaining > 0 ? formatClock(restRemaining) : "Ready"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[30, 60, 90, 120].map((secs) => (
            <Button
              key={secs}
              type="button"
              variant="secondary"
              className="min-h-9 px-2.5 text-xs"
              onClick={() => {
                setRestRemaining(secs);
                setRestPaused(false);
              }}
            >
              {secs}s
            </Button>
          ))}
          {restRemaining > 0 && (
            <Button
              type="button"
              variant="quiet"
              onClick={() => setRestPaused((value) => !value)}
              aria-label={restPaused ? "Resume rest timer" : "Pause rest timer"}
            >
              {restPaused ? <Play className="size-4" /> : <Pause className="size-4" />}
            </Button>
          )}
        </div>
      </Card>

      <Card aria-labelledby="guided-sets-title" className="space-y-3">
        <CardTitle id="guided-sets-title">Log sets</CardTitle>
        <div className="space-y-2.5">
          {current.sets.map((set, setIndex) => {
            const loadVal =
              measurement === "weighted" && set.loadGrams
                ? Number(loadGramsTo(set.loadGrams, unit).toFixed(2))
                : measurement === "assisted" && set.assistanceGrams !== undefined
                  ? Number(loadGramsTo(set.assistanceGrams, unit).toFixed(2))
                  : "";
            return (
              <div
                key={set.setId}
                className={cn(
                  "flex flex-wrap items-center gap-2 rounded-lg border p-3",
                  set.completed ? "border-accent/50 bg-selected/60" : "border-border bg-surface",
                )}
              >
                <span className="w-12 text-xs font-bold text-muted">Set {setIndex + 1}</span>
                {(measurement === "weighted" || measurement === "assisted") && (
                  <label className="flex items-center gap-1 text-xs text-muted">
                    <Input
                      type="number"
                      min={0}
                      step="0.5"
                      aria-label={`Set ${setIndex + 1} ${measurement === "assisted" ? "assistance" : "weight"} in ${unitLabel}`}
                      defaultValue={loadVal}
                      disabled={busy}
                      className="w-20 tabular-nums"
                      onBlur={(event) => {
                        const raw = Number(event.target.value);
                        if (!event.target.value || Number.isNaN(raw)) return;
                        const grams = loadGramsFrom(raw, unit);
                        updateSet(set.setId, (prev) =>
                          measurement === "assisted"
                            ? { ...prev, assistanceGrams: Math.max(0, grams) }
                            : { ...prev, loadGrams: Math.max(1, grams) },
                        );
                      }}
                    />
                    {unitLabel}
                  </label>
                )}
                {measurement === "timed" ? (
                  <label className="flex items-center gap-1 text-xs text-muted">
                    <Input
                      type="number"
                      min={1}
                      aria-label={`Set ${setIndex + 1} seconds`}
                      defaultValue={set.seconds ?? ""}
                      disabled={busy}
                      className="w-20 tabular-nums"
                      onBlur={(event) => {
                        const raw = Number(event.target.value);
                        if (!Number.isInteger(raw) || raw < 1) return;
                        updateSet(set.setId, (prev) => ({ ...prev, seconds: raw }));
                      }}
                    />
                    sec
                  </label>
                ) : (
                  <label className="flex items-center gap-1 text-xs text-muted">
                    <Input
                      type="number"
                      min={1}
                      aria-label={`Set ${setIndex + 1} reps`}
                      defaultValue={set.reps ?? ""}
                      disabled={busy}
                      className="w-20 tabular-nums"
                      onBlur={(event) => {
                        const raw = Number(event.target.value);
                        if (!Number.isInteger(raw) || raw < 1) return;
                        updateSet(set.setId, (prev) => ({ ...prev, reps: raw }));
                      }}
                    />
                    reps
                  </label>
                )}
                <NativeSelect
                  aria-label={`Set ${setIndex + 1} side`}
                  className="w-24 text-xs"
                  value={set.side ?? "both"}
                  disabled={busy}
                  onChange={(event) =>
                    updateSet(set.setId, (prev) => ({
                      ...prev,
                      side: event.target.value as "left" | "right" | "both",
                    }))
                  }
                >
                  <option value="both">Both</option>
                  <option value="left">Left</option>
                  <option value="right">Right</option>
                </NativeSelect>
                <Button
                  type="button"
                  variant={set.completed ? "primary" : "secondary"}
                  className="ml-auto min-h-10"
                  disabled={busy}
                  onClick={() =>
                    updateSet(set.setId, (prev) => ({ ...prev, completed: !prev.completed }), true)
                  }
                >
                  <Check className="size-4" aria-hidden="true" />{" "}
                  {set.completed ? "Done" : "Complete"}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      <nav
        aria-label="Guided workout controls"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:left-[14rem]"
      >
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button
              type="button"
              variant="secondary"
              disabled={index === 0}
              onClick={() => setIndex((value) => Math.max(0, value - 1))}
            >
              <ChevronLeft className="size-4" aria-hidden="true" /> Previous
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={index >= exercises.length - 1}
              onClick={() => setIndex((value) => Math.min(exercises.length - 1, value + 1))}
            >
              Next <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <Button
            type="button"
            disabled={busy || doneSets === 0}
            onClick={() => void completeSession()}
          >
            <Flag className="size-4" aria-hidden="true" /> {busy ? "Saving…" : "Finish workout"}
          </Button>
        </div>
      </nav>
    </div>
  );
}

export function GuidedWorkoutPage() {
  const active = useActiveWorkout();
  if (active.isPending) return <LoadingState />;
  if (active.isError)
    return (
      <div className="space-y-3">
        <ErrorNotice>{getAuthErrorMessage(active.error)}</ErrorNotice>
        <Button asChild variant="secondary">
          <Link to="/app/workouts/active">Back to active workout</Link>
        </Button>
      </div>
    );
  if (!active.data)
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Dumbbell}
          title="No active workout"
          description="Start a workout first to use Guided Training Mode."
        />
        <Button asChild>
          <Link to="/app/workouts/start">Start workout</Link>
        </Button>
      </div>
    );
  return <GuidedPlayer key={active.data.id} initial={active.data} />;
}
