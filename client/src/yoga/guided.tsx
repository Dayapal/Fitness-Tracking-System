import type { YogaRoutine } from "@repmetrics/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Wind,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { analyticsKey } from "../analytics/keys.ts";
import { getAuthErrorMessage } from "../auth/api.ts";
import { useExercise } from "../exercises/scope.tsx";
import { ExerciseMediaGallery } from "../learning/media.tsx";
import { YouTubeActionButton } from "../learning/video.tsx";
import { planningKeys } from "../planning/keys.ts";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import {
  finishWorkout,
  patchWorkout,
  startWorkout,
  useActiveWorkout,
  workoutKeys,
} from "../workouts/api.ts";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { getYogaRoutine, yogaKeys } from "./api.ts";

function formatClock(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function PoseVisual({ exerciseId }: { exerciseId: string }) {
  const query = useExercise(exerciseId);
  if (query.isPending || query.isError || !query.data) return null;
  const entry = query.data;
  return (
    <div className="space-y-3">
      <ExerciseMediaGallery entry={entry} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <YouTubeActionButton
          exerciseName={entry.name}
          videoUrl={entry.videos?.[0]?.verified ? entry.videos[0].sourceUrl : undefined}
          verified={entry.videos?.[0]?.verified}
          library="yoga"
          sanskritName={entry.sanskritName}
          movementPattern={entry.movementPattern}
          equipment={entry.equipment}
        />
        <Link
          to={`/app/exercises/${entry.id}`}
          className="text-xs font-medium text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          Full pose alignment guide
        </Link>
      </div>
    </div>
  );
}

function GuidedYogaPlayer({ routine }: { routine: YogaRoutine }) {
  const { accessToken, ownerId } = useWorkspaceAccount();
  const activeDraft = useActiveWorkout();
  const client = useQueryClient();
  const navigate = useNavigate();

  const [stepIndex, setStepIndex] = useState(0);
  const [side, setSide] = useState<"left" | "right">("left");
  const step = routine.steps[stepIndex]!;
  const [remaining, setRemaining] = useState(step.durationSeconds);
  const [running, setRunning] = useState(false);
  const [completedIndices, setCompletedIndices] = useState<number[]>([]);
  const [logging, setLogging] = useState(false);
  const [logError, setLogError] = useState<string>();

  function goToStep(nextIndex: number) {
    const next = routine.steps[nextIndex];
    if (!next) return;
    setStepIndex(nextIndex);
    setSide("left");
    setRemaining(next.durationSeconds);
    setRunning(false);
  }

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev > 1) return prev - 1;
        setRunning(false);
        if (step.sides === "each" && side === "left") {
          setSide("right");
          return step.durationSeconds;
        }
        setCompletedIndices((list) => (list.includes(stepIndex) ? list : [...list, stepIndex]));
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, step.sides, step.durationSeconds, side, stepIndex]);

  const progressPct = Math.round(
    ((stepIndex + (remaining === 0 ? 1 : 0)) / routine.steps.length) * 100,
  );
  const nextStep = routine.steps[stepIndex + 1];

  async function completeAndLog() {
    setLogError(undefined);
    if (activeDraft.data) {
      setLogError(
        "You already have an active workout draft. Finish or discard it first so we don't overwrite your session.",
      );
      return;
    }
    const entries = routine.steps
      .filter((item): item is typeof item & { exerciseId: string } => Boolean(item.exerciseId))
      .map((item) => ({
        entryId: crypto.randomUUID(),
        exerciseId: item.exerciseId,
        sets: [
          {
            setId: crypto.randomUUID(),
            completed: true,
            seconds: item.durationSeconds * (item.sides === "each" ? 2 : 1),
          },
        ],
      }));
    if (!entries.length) {
      setLogError(
        "Run the additive catalog seed first so yoga poses are linked to database IDs for logging.",
      );
      return;
    }
    setLogging(true);
    try {
      const draft = await startWorkout(accessToken, crypto.randomUUID(), {
        title: routine.name,
        workoutType: "yoga",
      });
      const updated = await patchWorkout(accessToken, draft.id, {
        revision: draft.revision,
        workoutType: "yoga",
        notes: `Guided yoga practice (${routine.totalMinutes} min).`,
        exercises: entries,
      });
      const finished = await finishWorkout(
        accessToken,
        updated.id,
        updated.revision,
        crypto.randomUUID(),
      );
      client.setQueryData(workoutKeys.active(ownerId), null);
      client.setQueryData(workoutKeys.detail(ownerId, finished.id), finished);
      void client.invalidateQueries({ queryKey: workoutKeys.history(ownerId) });
      void client.invalidateQueries({ queryKey: analyticsKey(ownerId) });
      void client.invalidateQueries({ queryKey: planningKeys.evidence(ownerId) });
      navigate(`/app/workouts/${finished.id}`, { replace: true });
    } catch (err) {
      setLogError(getAuthErrorMessage(err));
    } finally {
      setLogging(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5 pb-12">
      <header className="space-y-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to={`/app/yoga/routines/${routine.routineKey}`}
            className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Exit practice
          </Link>
          <span className="text-xs font-semibold text-accent">
            Pose {stepIndex + 1} of {routine.steps.length}
          </span>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-surface"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Yoga routine progress"
        >
          <div className="h-full bg-accent transition-all" style={{ width: `${progressPct}%` }} />
        </div>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{step.title}</h1>
          {step.sanskritName && (
            <p className="mt-0.5 text-sm font-medium text-accent italic">
              {step.sanskritName}
              {step.sides === "each" ? ` · ${side === "left" ? "Left side" : "Right side"}` : ""}
            </p>
          )}
        </div>
      </header>

      {step.exerciseId && <PoseVisual key={step.exerciseId} exerciseId={step.exerciseId} />}

      <Card className="space-y-4 text-center">
        <p className="text-5xl font-bold tracking-tight tabular-nums text-ink" role="timer">
          {formatClock(remaining)}
        </p>
        <p className="mx-auto max-w-lg text-sm leading-relaxed text-ink">{step.cue}</p>
        {step.breathCue && (
          <p className="inline-flex items-center justify-center gap-1.5 text-xs text-accent">
            <Wind className="size-4" aria-hidden="true" /> {step.breathCue}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <Button type="button" onClick={() => setRunning((value) => !value)}>
            {running ? (
              <>
                <Pause className="size-4" aria-hidden="true" /> Pause
              </>
            ) : (
              <>
                <Play className="size-4" aria-hidden="true" />{" "}
                {remaining === 0 ? "Hold again" : "Start hold"}
              </>
            )}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setRemaining(step.durationSeconds);
              setRunning(false);
            }}
          >
            <RotateCcw className="size-4" aria-hidden="true" /> Restart
          </Button>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={stepIndex === 0}
          onClick={() => goToStep(stepIndex - 1)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" /> Previous pose
        </Button>
        {nextStep ? (
          <Button type="button" variant="secondary" onClick={() => goToStep(stepIndex + 1)}>
            Next: {nextStep.title} <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button type="button" disabled={logging} onClick={() => void completeAndLog()}>
            <CheckCircle2 className="size-4" aria-hidden="true" />{" "}
            {logging ? "Logging session…" : "Complete & log session"}
          </Button>
        )}
      </div>

      {logError && <ErrorNotice>{logError}</ErrorNotice>}

      <Card className="space-y-1.5 text-sm">
        <p className="inline-flex items-center gap-1.5 font-semibold text-ink">
          <Sparkles className="size-4 text-accent" aria-hidden="true" /> Transition & preview
        </p>
        <p className="text-muted">{step.transition}</p>
        {nextStep && (
          <p className="text-xs text-muted">
            Up next: <strong className="text-ink">{nextStep.title}</strong> (
            {formatClock(nextStep.durationSeconds)})
          </p>
        )}
        {completedIndices.length > 0 && (
          <p className="text-xs text-accent">
            {completedIndices.length} of {routine.steps.length} poses timed.
          </p>
        )}
      </Card>
    </div>
  );
}

export function GuidedYogaPage() {
  const { routineKey = "" } = useParams();
  const { ownerId, accessToken } = useWorkspaceAccount();
  const query = useQuery({
    queryKey: yogaKeys.routine(ownerId, routineKey),
    queryFn: ({ signal }) => getYogaRoutine(accessToken, routineKey, signal),
  });

  if (query.isPending) return <LoadingState />;
  if (query.isError)
    return (
      <div className="space-y-3">
        <ErrorNotice>{getAuthErrorMessage(query.error)}</ErrorNotice>
        <Button asChild variant="secondary">
          <Link to="/app/yoga">Back to Yoga library</Link>
        </Button>
      </div>
    );
  return <GuidedYogaPlayer key={query.data.routineKey} routine={query.data} />;
}
