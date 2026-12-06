import { exerciseInputSchema, equipmentOptions, muscles } from "@repmetrics/shared";
import type { ExerciseDto, ExerciseInput } from "@repmetrics/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
import { planningKeys } from "../planning/keys.ts";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { Input, Label, NativeSelect } from "../ui/form.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import { exerciseKeys, saveExercise } from "./api.ts";
import {
  categoryLabels,
  difficultyLabels,
  equipmentLabels,
  measurementLabels,
  muscleLabels,
} from "./labels.ts";
import { useExercise, useExerciseAccount } from "./scope.tsx";

type Fields = Omit<ExerciseInput, "instructions"> & { instructions: string };
const defaults: Fields = {
  name: "",
  primaryMuscle: "chest",
  secondaryMuscles: [],
  equipment: ["none"],
  category: "compound",
  difficulty: "beginner",
  measurementType: "bodyweight",
  instructions: "",
};
const choices =
  "flex min-h-11 items-center gap-2 rounded-md border border-control px-2.5 text-sm has-checked:border-accent has-checked:bg-selected has-disabled:opacity-60";
const selectFields = [
  { key: "category", label: "Category", values: categoryLabels },
  { key: "difficulty", label: "Difficulty", values: difficultyLabels },
  { key: "measurementType", label: "Measurement", values: measurementLabels },
] as const;

function ExerciseEditor({ entry }: { entry?: ExerciseDto }) {
  const { ownerId, accessToken } = useExerciseAccount();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [validation, setValidation] = useState<string>();
  const { register, control, handleSubmit, setValue, getValues } = useForm<Fields>({
    defaultValues: entry
      ? {
          name: entry.name,
          primaryMuscle: entry.primaryMuscle,
          secondaryMuscles: entry.secondaryMuscles,
          equipment: entry.equipment,
          category: entry.category,
          difficulty: entry.difficulty,
          measurementType: entry.measurementType,
          instructions: entry.instructions.join("\n"),
        }
      : defaults,
  });
  const primary = useWatch({ control, name: "primaryMuscle" });
  const secondary = useWatch({ control, name: "secondaryMuscles" });
  const gear = useWatch({ control, name: "equipment" });
  const save = useMutation({
    mutationFn: (input: ExerciseInput) => saveExercise(accessToken, input, entry?.id),
    onSuccess: (value) => {
      client.setQueryData(exerciseKeys.detail(ownerId, value.id), value);
      void client.invalidateQueries({ queryKey: exerciseKeys.lists(ownerId) });
      if (entry) void client.invalidateQueries({ queryKey: planningKeys.templates(ownerId) });
      navigate(`/app/exercises/${value.id}`, { replace: true });
    },
  });
  const back = entry ? `/app/exercises/${entry.id}` : "/app/exercises";
  const submit = handleSubmit((values) => {
    setValidation(undefined);
    save.reset();
    const checked = exerciseInputSchema.safeParse({
      ...values,
      instructions: values.instructions
        .split("\n")
        .map((step) => step.trim())
        .filter(Boolean),
    });
    if (!checked.success) {
      const issue = checked.error.issues[0];
      setValidation(
        issue?.path[0] === "name"
          ? "Enter an exercise name between 2 and 80 characters."
          : issue?.path[0] === "instructions"
            ? "Enter one to eight instruction lines, each 280 characters or fewer."
            : (issue?.message ?? "Check your exercise details."),
      );
      return;
    }
    save.mutate(checked.data);
  });

  return (
    <div className="max-w-4xl space-y-5">
      <header className="border-b border-border pb-5">
        <Link
          className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"
          to={back}
        >
          <ArrowLeft className="size-4" aria-hidden="true" />{" "}
          {entry ? "Back to exercise" : "Back to exercises"}
        </Link>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {entry ? "Edit custom exercise" : "New custom exercise"}
        </h1>
        <p className="mt-2 text-sm text-muted">Custom exercises are private to your account.</p>
      </header>
      <Card aria-label="Exercise information">
        <form className="space-y-6" onSubmit={submit}>
          <div>
            <Label htmlFor="exercise-name">Exercise name</Label>
            <Input
              id="exercise-name"
              className="mt-2"
              required
              maxLength={80}
              {...register("name")}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="exercise-primary">Primary muscle</Label>
              <NativeSelect
                id="exercise-primary"
                className="mt-2"
                {...register("primaryMuscle", {
                  onChange: (event) =>
                    setValue(
                      "secondaryMuscles",
                      getValues("secondaryMuscles").filter(
                        (muscle) => muscle !== event.target.value,
                      ),
                    ),
                })}
              >
                {muscles.map((muscle) => (
                  <option key={muscle} value={muscle}>
                    {muscleLabels[muscle]}
                  </option>
                ))}
              </NativeSelect>
            </div>
            {selectFields.map(({ key, label, values }) => (
              <div key={key}>
                <Label htmlFor={`exercise-${key}`}>{label}</Label>
                <NativeSelect id={`exercise-${key}`} className="mt-2" {...register(key)}>
                  {Object.entries(values).map(([value, text]) => (
                    <option key={value} value={value}>
                      {text}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            ))}
          </div>
          <fieldset>
            <legend className="text-sm font-semibold">Secondary muscles</legend>
            <div className="mt-2 grid gap-2 min-[430px]:grid-cols-2 lg:grid-cols-3">
              {muscles
                .filter((muscle) => muscle !== primary)
                .map((muscle) => (
                  <label className={choices} key={muscle}>
                    <input
                      type="checkbox"
                      className="accent-accent"
                      checked={secondary.includes(muscle)}
                      onChange={(event) =>
                        setValue(
                          "secondaryMuscles",
                          event.target.checked
                            ? [...secondary, muscle]
                            : secondary.filter((value) => value !== muscle),
                        )
                      }
                    />{" "}
                    {muscleLabels[muscle]}
                  </label>
                ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold">Equipment</legend>
            <p className="mt-1 text-sm text-muted">Select up to four equipment types.</p>
            <div className="mt-2 grid gap-2 min-[430px]:grid-cols-2 lg:grid-cols-3">
              {equipmentOptions.map((equipment) => (
                <label className={choices} key={equipment}>
                  <input
                    type="checkbox"
                    className="accent-accent"
                    checked={gear.includes(equipment)}
                    disabled={equipment !== "none" && gear.length >= 4 && !gear.includes(equipment)}
                    onChange={(event) => {
                      const next =
                        equipment === "none"
                          ? [equipment]
                          : event.target.checked
                            ? [...gear.filter((value) => value !== "none"), equipment]
                            : gear.filter((value) => value !== equipment);
                      setValue("equipment", next.length ? next : ["none"]);
                    }}
                  />{" "}
                  {equipmentLabels[equipment]}
                </label>
              ))}
            </div>
          </fieldset>
          <div>
            <Label htmlFor="exercise-instructions-input">Instructions</Label>
            <p id="exercise-instructions-help" className="mt-1 text-sm text-muted">
              Write one step per line.
            </p>
            <textarea
              id="exercise-instructions-input"
              aria-describedby="exercise-instructions-help"
              className="mt-2 min-h-28 w-full rounded-md border border-control bg-surface p-3 text-sm text-ink"
              required
              {...register("instructions")}
            />
          </div>
          {(validation || save.isError) && (
            <ErrorNotice>{validation ?? getAuthErrorMessage(save.error)}</ErrorNotice>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save exercise"}
            </Button>
            <Button asChild variant="quiet">
              <Link to={back}>Cancel</Link>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export function NewExercise() {
  return <ExerciseEditor />;
}

export function EditExercise() {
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
      </div>
    );
  if (!query.data.isCustom) return <Navigate to={`/app/exercises/${exerciseId}`} replace />;
  return <ExerciseEditor key={query.data.id} entry={query.data} />;
}
