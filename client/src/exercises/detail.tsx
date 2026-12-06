import * as Dialog from "@radix-ui/react-dialog";
import type { ExerciseDto } from "@repmetrics/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Archive, ArrowLeft, Pencil } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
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
  measurementLabels,
  muscleLabels,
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
  const details = [
    ["Primary muscle", muscleLabels[entry.primaryMuscle]],
    [
      "Secondary muscles",
      entry.secondaryMuscles.map((muscle) => muscleLabels[muscle]).join(", ") || "None",
    ],
    ["Equipment", entry.equipment.map((equipment) => equipmentLabels[equipment]).join(", ")],
    ["Category", categoryLabels[entry.category]],
    ["Difficulty", difficultyLabels[entry.difficulty]],
    ["Measurement", measurementLabels[entry.measurementType]],
  ];

  return (
    <div className="space-y-5">
      <header className="border-b border-border pb-5">
        <Link
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"
          to="/app/exercises"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to exercises
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="mb-1 text-sm text-muted">
              {entry.isCustom ? "Custom exercise" : "Catalog exercise"}
            </p>
            <h1 className="text-3xl font-semibold tracking-tight wrap-anywhere sm:text-4xl">
              {entry.name}
            </h1>
          </div>
          {entry.isCustom && (
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link to="edit">
                  <Pencil aria-hidden="true" /> Edit
                </Link>
              </Button>
              <ArchiveExercise entry={entry} />
            </div>
          )}
        </div>
      </header>
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Card aria-labelledby="exercise-instructions">
          <CardTitle id="exercise-instructions">How to perform this exercise</CardTitle>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-ink marker:font-semibold marker:text-accent">
            {entry.instructions.map((step, index) => (
              <li className="pl-1 wrap-anywhere" key={`${index}-${step}`}>
                {step}
              </li>
            ))}
          </ol>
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
    </div>
  );
}
