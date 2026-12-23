import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, ArrowUpRight, Clock, Sparkles, Wind } from "lucide-react";
import { Link, useParams } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
import { difficultyLabels } from "../exercises/labels.ts";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { getYogaRoutine, yogaKeys } from "./api.ts";

function formatStepDuration(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem ? `${mins}m ${rem}s` : `${mins} min`;
}

export function YogaRoutineDetailPage() {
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
          <Link to="/app/yoga">Back to Yoga</Link>
        </Button>
      </div>
    );

  const routine = query.data;
  const totalSeconds = routine.steps.reduce(
    (sum, step) => sum + step.durationSeconds * (step.sides === "each" ? 2 : 1),
    0,
  );

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-5">
        <Link
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"
          to="/app/yoga"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to Yoga library
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
              <Sparkles className="size-3.5" aria-hidden="true" /> Guided Sequence
            </p>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{routine.name}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
              {routine.description}
            </p>
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1 rounded border border-border bg-card px-2.5 py-1">
                <Clock className="size-3.5 text-accent" aria-hidden="true" /> ~
                {Math.round(totalSeconds / 60)} min ({routine.steps.length} steps)
              </span>
              <span className="rounded border border-border bg-card px-2.5 py-1">
                {difficultyLabels[routine.difficulty]}
              </span>
              {routine.focusAreas.map((area) => (
                <span key={area} className="rounded border border-border bg-card px-2.5 py-1">
                  {area}
                </span>
              ))}
            </div>
          </div>
          <Button asChild>
            <Link to={`/app/yoga/routines/${routine.routineKey}/practice`}>
              Start guided practice
            </Link>
          </Button>
        </div>
      </header>

      <Card aria-labelledby="routine-precautions">
        <CardTitle id="routine-precautions" className="inline-flex items-center gap-2 text-base">
          <AlertTriangle className="size-4 text-accent" aria-hidden="true" /> Before you begin
        </CardTitle>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-muted">
          {routine.precautions.map((note, index) => (
            <li key={`${index}-${note}`}>{note}</li>
          ))}
        </ul>
      </Card>

      <section aria-labelledby="routine-sequence" className="space-y-3">
        <h2 id="routine-sequence" className="text-xl font-semibold tracking-tight">
          Pose sequence
        </h2>
        <ol className="space-y-3">
          {routine.steps.map((step, index) => (
            <li
              key={`${step.poseKey}-${index}`}
              className="rounded-xl border border-border bg-card p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid size-7 shrink-0 place-items-center rounded-md bg-selected text-xs font-bold text-accent">
                      {index + 1}
                    </span>
                    <h3 className="text-base font-semibold text-ink">{step.title}</h3>
                    {step.sanskritName && (
                      <span className="text-xs font-medium text-accent italic">
                        {step.sanskritName}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink">{step.cue}</p>
                  {step.breathCue && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted">
                      <Wind className="size-3.5 text-accent" aria-hidden="true" /> {step.breathCue}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-muted">
                    <strong className="font-medium text-ink">Transition:</strong> {step.transition}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  <span className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-ink">
                    {formatStepDuration(step.durationSeconds)}
                    {step.sides === "each" ? " / side" : ""}
                  </span>
                  {step.exerciseId && (
                    <Link
                      to={`/app/exercises/${step.exerciseId}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-accent underline-offset-4 hover:underline"
                    >
                      Pose guide <ArrowUpRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
