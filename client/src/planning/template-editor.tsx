import { templateInputSchema } from "@repmetrics/shared/planning";
import type { Template, TemplateInput, TemplateSet } from "@repmetrics/shared/planning";
import { loadGramsFrom, loadGramsTo, workoutLimits } from "@repmetrics/shared/workouts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { getRequestErrorCode } from "../auth/api.ts";
import { measurementLabels } from "../exercises/labels.ts";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { Input, Label } from "../ui/form.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { useActiveWorkout, workoutKeys } from "../workouts/api.ts";
import { ExercisePicker } from "../workouts/picker.tsx";
import {
  beginTemplate,
  createTemplate,
  deleteTemplate,
  updateTemplate,
  useTemplate,
} from "./api.ts";
import { PlanningError, PlanningHeader, RemoveAction } from "./controls.tsx";
import { planningKeys } from "./keys.ts";

const keys = ["reps", "loadGrams", "assistanceGrams", "seconds", "restSeconds"] as const;
type SetField = (typeof keys)[number];
type DraftSet = Partial<Record<SetField, string>> & { id: string };
type DraftEntry = Omit<Template["exercises"][number], "sets"> & { id: string; sets: DraftSet[] };
const blankSet = (): DraftSet => ({ id: crypto.randomUUID() });
const isWeight = (field: SetField) => field === "loadGrams" || field === "assistanceGrams";

export function TemplateEditorPage() {
  const { templateId } = useParams();
  const template = useTemplate(templateId);
  if (templateId && template.isPending) return <LoadingState />;
  if (templateId && template.isError)
    return <PlanningError error={template.error} retry={() => void template.refetch()} />;
  return <TemplateForm key={templateId ?? "new"} template={template.data} />;
}

function TemplateForm({ template }: { template: Template | undefined }) {
  const {
    ownerId,
    accessToken,
    preferences: { units },
  } = useWorkspaceAccount();
  const unit = units === "metric" ? "kg" : "lb";
  const client = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(template?.name ?? "");
  const [folder, setFolder] = useState(template?.folder ?? "");
  const [notes, setNotes] = useState(template?.notes ?? "");
  const [error, setError] = useState<string>();
  const [exercises, setExercises] = useState<DraftEntry[]>(() =>
    (template?.exercises ?? []).map((entry) => ({
      ...entry,
      id: crypto.randomUUID(),
      sets: entry.sets.map((set) => ({
        id: crypto.randomUUID(),
        ...Object.fromEntries(
          keys.flatMap((key) => {
            const value = set[key];
            return value === undefined
              ? []
              : [
                  [
                    key,
                    isWeight(key)
                      ? String(Number(loadGramsTo(value, units).toFixed(3)))
                      : String(value),
                  ],
                ];
          }),
        ),
      })),
    })),
  );
  const total = exercises.reduce((sum, item) => sum + item.sets.length, 0);
  const refresh = () => {
    void client.invalidateQueries({ queryKey: planningKeys.templates(ownerId) });
  };
  const save = useMutation({
    mutationFn: (input: TemplateInput) =>
      template
        ? updateTemplate(accessToken, template.id, { ...input, revision: template.revision })
        : createTemplate(accessToken, input),
    onSuccess: async (saved) => {
      const queryKey = planningKeys.template(ownerId, saved.id);
      await client.cancelQueries({ queryKey, exact: true });
      client.setQueryData(queryKey, saved);
      refresh();
      navigate("/app/templates");
    },
  });

  function update(id: string, change: (entry: DraftEntry) => DraftEntry) {
    setExercises((current) => current.map((item) => (item.id === id ? change(item) : item)));
  }

  function move(index: number, step: number) {
    setExercises((current) => {
      const next = [...current];
      const first = next[index];
      const other = next[index + step];
      if (first && other) {
        next[index] = other;
        next[index + step] = first;
      }
      return next;
    });
  }

  function payload(set: DraftSet): TemplateSet {
    return Object.fromEntries(
      keys.flatMap((key) => {
        const value = set[key];
        if (!value) return [];
        return [[key, isWeight(key) ? loadGramsFrom(Number(value), units) : Number(value)]];
      }),
    );
  }

  return (
    <div className="grid min-w-0 gap-4">
      <Link
        to="/app/templates"
        className="inline-flex w-fit min-h-10 items-center gap-2 rounded text-sm font-semibold text-accent"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Templates
      </Link>
      <PlanningHeader
        title={template ? "Edit template" : "New template"}
        description="Set the exercise order and targets for a new draft."
      >
        {template && <StartFromTemplate template={template} />}
      </PlanningHeader>
      <form
        className="grid min-w-0 gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          setError(undefined);
          const input = templateInputSchema.safeParse({
            name,
            folder,
            notes,
            exercises: exercises.map(({ exerciseId, sets }) => ({
              exerciseId,
              sets: sets.map(payload),
            })),
          });
          if (!input.success) {
            setError(input.error.issues[0]?.message ?? "Check your template fields.");
            return;
          }
          save.mutate(input.data);
        }}
      >
        <Card className="grid gap-3 sm:grid-cols-2">
          <Label>
            Template name{" "}
            <Input
              className="mt-1"
              maxLength={120}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Label>
          <Label>
            Folder{" "}
            <Input
              className="mt-1"
              maxLength={60}
              value={folder}
              onChange={(event) => setFolder(event.target.value)}
            />
          </Label>
          <Label className="sm:col-span-2">
            Workout notes{" "}
            <textarea
              maxLength={2000}
              rows={3}
              value={notes}
              className="mt-1 block w-full rounded-md border border-control bg-surface p-3 text-sm"
              onChange={(event) => setNotes(event.target.value)}
            />
          </Label>
        </Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Exercises</h2>
          <ExercisePicker
            disabled={exercises.length >= workoutLimits.exercises || total >= workoutLimits.sets}
            onPick={(exercise) =>
              setExercises((current) => [
                ...current,
                {
                  id: crypto.randomUUID(),
                  exerciseId: exercise.id,
                  name: exercise.name,
                  measurementType: exercise.measurementType,
                  available: true,
                  sets: [blankSet()],
                },
              ])
            }
          />
        </div>
        {!exercises.length && (
          <p className="rounded-md border border-dashed border-border p-5 text-sm text-muted">
            Add an exercise to define its default sets.
          </p>
        )}
        {exercises.map((entry, index) => {
          const fields: { key: SetField; label: string }[] = [
            entry.measurementType === "timed"
              ? { key: "seconds", label: "Duration (seconds)" }
              : { key: "reps", label: "Reps" },
            ...(entry.measurementType === "weighted"
              ? [{ key: "loadGrams" as const, label: `Load (${unit})` }]
              : entry.measurementType === "assisted"
                ? [{ key: "assistanceGrams" as const, label: `Assistance (${unit})` }]
                : []),
            { key: "restSeconds", label: "Rest (seconds)" },
          ];
          return (
            <Card key={entry.id} aria-label={entry.name} className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-semibold wrap-anywhere">{entry.name}</h3>
                  <p className="text-xs text-muted">{measurementLabels[entry.measurementType]}</p>
                  {!entry.available && (
                    <p className="text-sm text-error">
                      Unavailable. Remove it and add an available exercise.
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button
                    size="icon"
                    variant="quiet"
                    title="Move up"
                    aria-label={`Move ${entry.name} up`}
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <ArrowUp aria-hidden="true" />
                  </Button>
                  <Button
                    size="icon"
                    variant="quiet"
                    title="Move down"
                    aria-label={`Move ${entry.name} down`}
                    disabled={index === exercises.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <ArrowDown aria-hidden="true" />
                  </Button>
                  <Button
                    size="icon"
                    variant="quiet"
                    aria-label={`Remove ${entry.name}`}
                    onClick={() =>
                      setExercises((current) => current.filter(({ id }) => id !== entry.id))
                    }
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              </div>
              {entry.sets.map((set, setIndex) => (
                <fieldset
                  key={set.id}
                  className="grid min-w-0 grid-cols-2 items-end gap-2 rounded-md border border-border p-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]"
                >
                  <legend className="px-1 text-xs font-semibold text-muted">
                    Default set {setIndex + 1}
                  </legend>
                  {fields.map(({ key, label }) => (
                    <Label key={key} className="min-w-0 text-xs">
                      {label}
                      <Input
                        className="mt-1"
                        type="number"
                        min={key === "restSeconds" || isWeight(key) ? 0 : 1}
                        step={isWeight(key) ? "any" : 1}
                        value={set[key] ?? ""}
                        onChange={(event) => {
                          const value = event.currentTarget.value;
                          update(entry.id, (item) => ({
                            ...item,
                            sets: item.sets.map((row) =>
                              row.id === set.id ? { ...row, [key]: value } : row,
                            ),
                          }));
                        }}
                      />
                    </Label>
                  ))}
                  <Button
                    size="icon"
                    variant="quiet"
                    disabled={entry.sets.length === 1}
                    aria-label={`Remove default set ${setIndex + 1}`}
                    onClick={() =>
                      update(entry.id, (item) => ({
                        ...item,
                        sets: item.sets.filter(({ id }) => id !== set.id),
                      }))
                    }
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </fieldset>
              ))}
              <Button
                variant="secondary"
                disabled={
                  entry.sets.length >= workoutLimits.setsPerExercise || total >= workoutLimits.sets
                }
                onClick={() =>
                  update(entry.id, (item) => ({ ...item, sets: [...item.sets, blankSet()] }))
                }
              >
                <Plus aria-hidden="true" /> Add default set
              </Button>
            </Card>
          );
        })}
        {error && <ErrorNotice>{error}</ErrorNotice>}
        {save.isError && <PlanningError error={save.error} />}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={save.isPending || !exercises.length}>
            {save.isPending ? "Saving…" : "Save template"}
          </Button>
          {template && (
            <RemoveAction
              label="Delete template"
              description="Permanently remove this saved routine."
              remove={() => deleteTemplate(accessToken, template.id, template.revision)}
              onSuccess={() => {
                refresh();
                navigate("/app/templates");
              }}
            />
          )}
        </div>
      </form>
    </div>
  );
}

function StartFromTemplate({ template }: { template: Template }) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const query = useQueryClient();
  const navigate = useNavigate();
  const active = useActiveWorkout();
  const key = useRef<string | undefined>(undefined);
  const start = useMutation({
    mutationFn: () =>
      beginTemplate(accessToken, template.id, (key.current ??= crypto.randomUUID())),
    onSuccess: (draft) => {
      query.setQueryData(workoutKeys.active(ownerId), draft);
      navigate("/app/workouts/active");
    },
    onError: (reason) => {
      const code = getRequestErrorCode(reason);
      if (code === "IDEMPOTENCY_RESULT_CHANGED" || code === "IDEMPOTENCY_KEY_EXPIRED")
        key.current = undefined;
      if (code === "ACTIVE_DRAFT_EXISTS" || code === "IDEMPOTENCY_RESULT_CHANGED")
        void active.refetch();
    },
  });
  const blocked = template.exercises.some(({ available }) => !available);
  return (
    <div className="grid justify-items-start gap-2">
      {active.data ? (
        <Button asChild>
          <Link to="/app/workouts/active">Resume active workout</Link>
        </Button>
      ) : (
        <Button
          disabled={blocked || start.isPending || active.isPending}
          onClick={() => start.mutate()}
        >
          {start.isPending ? "Starting…" : "Start workout"}
        </Button>
      )}
      {blocked && <p className="text-xs text-error">Replace unavailable exercises to start.</p>}
      {start.isError && !active.data && <PlanningError error={start.error} />}
    </div>
  );
}
