import * as Dialog from "@radix-ui/react-dialog";
import type { ExerciseDto } from "@repmetrics/shared";
import { getRecommendedPrescription, inferExerciseLibrary } from "@repmetrics/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Pencil,
  Sparkles,
  Wind,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
import { AddToWorkoutButton, FavoriteButton } from "../learning/actions.tsx";
import { ExerciseMediaGallery } from "../learning/media.tsx";
import { ExerciseVideoPlayer, YouTubeActionButton } from "../learning/video.tsx";
import { planningKeys } from "../planning/keys.ts";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import { Table, TableCell, TableHead, TableRow } from "../ui/table.tsx";
import { archiveExercise, exerciseKeys } from "./api.ts";
import {
  categoryLabels,
  difficultyLabels,
  equipmentLabels,
  flexibilityLabels,
  libraryLabels,
  measurementLabels,
  movementPatternLabels,
  muscleLabels,
  trainingTypeLabels,
} from "./labels.ts";
import { useExercise, useExerciseAccount } from "./scope.tsx";

function ArchiveExercise({ entry }: { entry: ExerciseDto }) {
  const { ownerId, accessToken } = useExerciseAccount();
  const client = useQueryClient();
  const navigate = useNavigate();
  const archive = useMutation({
    mutationFn: () => archiveExercise(accessToken, entry.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: exerciseKeys.lists(ownerId) });
      void client.invalidateQueries({ queryKey: planningKeys.templates(ownerId) });
      client.removeQueries({
        queryKey: exerciseKeys.detail(ownerId, entry.id),
        exact: true,
      });
      navigate("/app/exercises", { replace: true });
    },
  });

  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (open) archive.reset();
      }}
    >
      <Dialog.Trigger asChild>
        <Button variant="secondary">
          <Archive aria-hidden="true" /> Archive
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-1/2 rounded-xl border border-border bg-surface p-5 text-ink shadow-xl sm:p-6"
          onEscapeKeyDown={(event) => {
            if (archive.isPending) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (archive.isPending) event.preventDefault();
          }}
        >
          <Dialog.Title className="text-lg font-semibold tracking-tight">
            Archive exercise?
          </Dialog.Title>
          <Dialog.Description className="mt-2 text-sm leading-relaxed text-muted wrap-anywhere">
            {entry.name} will be removed from your library.
          </Dialog.Description>
          {archive.isError && (
            <div className="mt-3">
              <ErrorNotice>{getAuthErrorMessage(archive.error)}</ErrorNotice>
            </div>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="secondary" disabled={archive.isPending}>
                Cancel
              </Button>
            </Dialog.Close>
            <Button onClick={() => archive.mutate()} disabled={archive.isPending}>
              {archive.isPending ? "Archiving…" : "Archive exercise"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ExerciseDetail() {
  const { exerciseId = "" } = useParams();
  const query = useExercise(exerciseId);
  if (query.isPending) return <LoadingState />;
  if (query.isError)
    return (
      <div className="space-y-3">
        <ErrorNotice>{getAuthErrorMessage(query.error)}</ErrorNotice>
        <Button asChild variant="secondary">
          <Link to="/app/exercises">Back to exercises</Link>
        </Button>
        <Button variant="quiet" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );

  const entry = query.data;
  const library = inferExerciseLibrary(entry);
  const prescription = getRecommendedPrescription(entry);
  const details: [string, string][] = [
    ["Library", libraryLabels[library]],
    ["Primary muscle", muscleLabels[entry.primaryMuscle]],
    [
      "Secondary muscles",
      entry.secondaryMuscles.map((muscle) => muscleLabels[muscle]).join(", ") || "None",
    ],
    ["Equipment", entry.equipment.map((equipment) => equipmentLabels[equipment]).join(", ")],
    ["Category", categoryLabels[entry.category]],
    ["Difficulty", difficultyLabels[entry.difficulty]],
    ["Measurement", measurementLabels[entry.measurementType]],
    ["Recommended sets", prescription.sets],
    [library === "yoga" ? "Recommended duration" : "Recommended reps / hold", prescription.target],
    ["Rest interval", prescription.rest],
  ];
  if (entry.trainingType) details.push(["Training type", trainingTypeLabels[entry.trainingType]]);
  if (entry.movementPattern)
    details.push(["Movement pattern", movementPatternLabels[entry.movementPattern]]);
  if (entry.flexibilityLevel)
    details.push(["Flexibility demand", flexibilityLabels[entry.flexibilityLevel]]);
  if (entry.holdSecondsDefault)
    details.push(["Suggested hold", `${entry.holdSecondsDefault} seconds`]);

  return (
    <div className="space-y-5">
      <header className="border-b border-border pb-5">
        <Link
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"
          to={library === "yoga" ? "/app/yoga" : "/app/exercises"}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />{" "}
          {library === "yoga" ? "Back to Yoga & Mindfulness" : "Back to exercises"}
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="mb-1 text-sm text-muted">
              {libraryLabels[library]} <span aria-hidden="true">·</span>{" "}
              {entry.isCustom ? "Custom exercise" : "Catalog exercise"}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight wrap-anywhere sm:text-4xl">
              {entry.name}
            </h1>
            {entry.sanskritName && (
              <p className="mt-1 text-base font-medium text-accent italic">{entry.sanskritName}</p>
            )}
            {entry.description && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                {entry.description}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {library === "yoga" ? (
              <Button asChild>
                <Link to="/app/yoga">
                  <Sparkles aria-hidden="true" /> Explore yoga routines
                </Link>
              </Button>
            ) : (
              <AddToWorkoutButton entry={entry} />
            )}
            <YouTubeActionButton
              exerciseName={entry.name}
              videoUrl={entry.videos?.[0]?.verified ? entry.videos[0].sourceUrl : undefined}
              verified={entry.videos?.[0]?.verified}
              library={entry.library}
              sanskritName={entry.sanskritName}
              movementPattern={entry.movementPattern}
              equipment={entry.equipment}
            />
            <FavoriteButton exerciseId={entry.id} exerciseName={entry.name} />
            {entry.isCustom && (
              <>
                <Button asChild variant="secondary">
                  <Link to="edit">
                    <Pencil aria-hidden="true" /> Edit
                  </Link>
                </Button>
                <ArchiveExercise entry={entry} />
              </>
            )}
          </div>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card aria-labelledby="exercise-visuals">
          <CardTitle id="exercise-visuals" className="mb-3">
            Visual demonstration
          </CardTitle>
          <ExerciseMediaGallery entry={entry} />
        </Card>
        <Card aria-labelledby="exercise-video">
          <CardTitle id="exercise-video" className="mb-3">
            Video guide
          </CardTitle>
          <ExerciseVideoPlayer
            videos={entry.videos}
            exerciseName={entry.name}
            library={entry.library}
            sanskritName={entry.sanskritName}
            movementPattern={entry.movementPattern}
            equipment={entry.equipment}
          />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Card aria-labelledby="exercise-instructions">
          <CardTitle id="exercise-instructions">
            {library === "yoga" ? "Step-by-step alignment guide" : "How to perform this exercise"}
          </CardTitle>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-ink marker:font-semibold marker:text-accent">
            {entry.instructions.map((step, index) => (
              <li className="pl-1 wrap-anywhere" key={`${index}-${step}`}>
                {step}
              </li>
            ))}
          </ol>
          {entry.breathing && (
            <div className="mt-5 rounded-lg border border-border bg-surface p-3.5">
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
                <Wind className="size-3.5" aria-hidden="true" /> Breathing technique
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">{entry.breathing}</p>
            </div>
          )}
          <div className="mt-4 rounded-lg border border-border bg-page p-3 text-xs leading-relaxed text-muted">
            <strong className="text-ink">Safety reminder:</strong> Stop immediately if you
            experience sharp pain, dizziness, numbness, or unusual discomfort. Consult a qualified
            professional before attempting heavy loads or advanced inversions.
          </div>
        </Card>
        <Card aria-labelledby="exercise-details">
          <CardTitle id="exercise-details">Exercise details</CardTitle>
          <Table>
            <caption className="sr-only">Exercise details</caption>
            <tbody>
              {details.map(([label, value]) => (
                <TableRow key={label}>
                  <TableHead scope="row">{label}</TableHead>
                  <TableCell>{value}</TableCell>
                </TableRow>
              ))}
            </tbody>
          </Table>
        </Card>
      </div>

      {(entry.benefits?.length || entry.alignment?.length) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {entry.benefits?.length ? (
            <Card aria-labelledby="exercise-benefits">
              <CardTitle id="exercise-benefits">Key benefits</CardTitle>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-ink">
                {entry.benefits.map((benefit, index) => (
                  <li className="flex items-start gap-2" key={`${index}-${benefit}`}>
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-accent"
                      aria-hidden="true"
                    />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          {entry.alignment?.length ? (
            <Card aria-labelledby="exercise-alignment">
              <CardTitle id="exercise-alignment">Body alignment cues</CardTitle>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink marker:text-accent">
                {entry.alignment.map((cue, index) => (
                  <li key={`${index}-${cue}`}>{cue}</li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      )}

      {(entry.commonMistakes?.length || entry.safetyNotes?.length) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {entry.commonMistakes?.length ? (
            <Card aria-labelledby="exercise-mistakes">
              <CardTitle id="exercise-mistakes">Common mistakes & fixes</CardTitle>
              <dl className="mt-3 space-y-3 text-sm">
                {entry.commonMistakes.map((mistake, index) => (
                  <div
                    key={`${index}-${mistake.title}`}
                    className="rounded-lg border border-border bg-surface p-3"
                  >
                    <dt className="font-semibold text-error">{mistake.title}</dt>
                    <dd className="mt-1 leading-relaxed text-muted">{mistake.correction}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          ) : null}
          {entry.safetyNotes?.length ? (
            <Card aria-labelledby="exercise-safety">
              <CardTitle id="exercise-safety" className="inline-flex items-center gap-2">
                <AlertTriangle className="size-4 text-accent" aria-hidden="true" /> Safety
                precautions
              </CardTitle>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink marker:text-accent">
                {entry.safetyNotes.map((note, index) => (
                  <li key={`${index}-${note}`}>{note}</li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      )}

      {(entry.modifications?.length ||
        entry.progressions?.length ||
        entry.counterposes?.length) && (
        <div className="grid gap-4 lg:grid-cols-3">
          {entry.modifications?.length ? (
            <Card aria-labelledby="exercise-modifications">
              <CardTitle id="exercise-modifications">Easier modifications</CardTitle>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
                {entry.modifications.map((item, index) => (
                  <li key={`${index}-${item}`}>{item}</li>
                ))}
              </ul>
            </Card>
          ) : null}
          {entry.progressions?.length ? (
            <Card aria-labelledby="exercise-progressions">
              <CardTitle id="exercise-progressions">Progressions</CardTitle>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
                {entry.progressions.map((item, index) => (
                  <li key={`${index}-${item}`}>{item}</li>
                ))}
              </ul>
            </Card>
          ) : null}
          {entry.counterposes?.length ? (
            <Card aria-labelledby="exercise-counterposes">
              <CardTitle id="exercise-counterposes">Counterposes</CardTitle>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
                {entry.counterposes.map((item, index) => (
                  <li key={`${index}-${item}`}>{item}</li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
