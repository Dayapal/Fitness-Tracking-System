import { objectIdSchema } from "@repmetrics/shared";
import type { ExerciseDto } from "@repmetrics/shared";
import {
  exerciseSnapshotSchema,
  loadGramsFrom,
  loadGramsTo,
  workoutLimits,
  workoutPatchSchema,
  workoutRevisionSchema,
  workoutSetIssue,
  workoutSetSchema,
} from "@repmetrics/shared/workouts";
import type { Workout, WorkoutMeasurement, WorkoutSet } from "@repmetrics/shared/workouts";
import { z } from "zod";
import { createStore } from "zustand/vanilla";
import { clearWorkoutRecovery, workoutStorageEpoch, workoutStorageKey } from "./local.ts";

const field = z.string().max(20);
const draftSet = z.strictObject({
  setId: z.uuid(),
  completed: z.boolean(),
  reps: field,
  weight: field,
  seconds: field,
  restSeconds: field,
  rpe: field,
});
const draftEntry = z.strictObject({
  entryId: z.uuid(),
  exerciseId: objectIdSchema,
  snapshot: exerciseSnapshotSchema,
  sets: z.array(draftSet).max(workoutLimits.setsPerExercise),
});
const draftFields = z.strictObject({
  title: z.string().max(120),
  notes: z.string().max(2000),
  exercises: z.array(draftEntry).max(workoutLimits.exercises),
  startedAt: field,
  completedAt: field,
});
const unitsSchema = z.enum(["metric", "imperial"]);
const recovery = z.strictObject({
  pending: z
    .strictObject({ revision: workoutRevisionSchema, units: unitsSchema, fields: draftFields })
    .optional(),
  timerEndsAt: z.number().positive().optional(),
});

export type DraftSet = z.infer<typeof draftSet>;
export type DraftEntry = z.infer<typeof draftEntry>;
export type DraftFields = z.infer<typeof draftFields>;
export type UnitSystem = z.infer<typeof unitsSchema>;

export const emptySet = (): DraftSet => ({
  setId: crypto.randomUUID(),
  completed: false,
  reps: "",
  weight: "",
  seconds: "",
  restSeconds: "",
  rpe: "",
});

export function newEntry(exercise: ExerciseDto): DraftEntry {
  const { id, name, measurementType, primaryMuscle, secondaryMuscles } = exercise;
  return {
    entryId: crypto.randomUUID(),
    exerciseId: id,
    snapshot: { name, measurementType, primaryMuscle, secondaryMuscles },
    sets: [emptySet()],
  };
}

function deviceTime(instant: string) {
  const date = new Date(instant);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}

function initialFields(workout: Workout, units: UnitSystem): DraftFields {
  return {
    title: workout.title,
    notes: workout.notes,
    startedAt: deviceTime(workout.startedAt),
    completedAt: workout.completedAt ? deviceTime(workout.completedAt) : "",
    exercises: workout.exercises.map((entry) => ({
      ...entry,
      sets: entry.sets.map((set) => {
        const grams = set.loadGrams ?? set.assistanceGrams;
        return {
          setId: set.setId,
          completed: set.completed,
          reps: set.reps?.toString() ?? "",
          weight: grams === undefined ? "" : String(Number(loadGramsTo(grams, units).toFixed(3))),
          seconds: set.seconds?.toString() ?? "",
          restSeconds: set.restSeconds?.toString() ?? "",
          rpe: set.rpe?.toString() ?? "",
        };
      }),
    })),
  };
}

const number = (value: string) => (value.trim() ? Number(value) : undefined);

export function setPayload(set: DraftSet, kind: WorkoutMeasurement, units: UnitSystem) {
  const weight = number(set.weight);
  const grams = weight === undefined ? undefined : loadGramsFrom(weight, units);
  const result = workoutSetSchema.safeParse({
    setId: set.setId,
    completed: set.completed,
    reps: kind === "timed" ? undefined : number(set.reps),
    seconds: kind === "timed" ? number(set.seconds) : undefined,
    loadGrams: kind === "weighted" ? grams : undefined,
    assistanceGrams: kind === "assisted" ? grams : undefined,
    restSeconds: number(set.restSeconds),
    rpe: number(set.rpe),
  });
  if (!result.success)
    return {
      error: "Check the set values. Use positive repetitions or duration and an RPE from 1 to 10.",
    } as const;
  const issue = workoutSetIssue(result.data, kind);
  return issue ? ({ error: issue } as const) : ({ data: result.data } as const);
}

export function workoutPayload(
  fields: DraftFields,
  units: UnitSystem,
  workout: Workout,
  revision: number,
) {
  const exercises = [];
  for (const entry of fields.exercises) {
    const sets: WorkoutSet[] = [];
    for (const [index, set] of entry.sets.entries()) {
      const parsed = setPayload(set, entry.snapshot.measurementType, units);
      if ("error" in parsed)
        return { error: `${entry.snapshot.name}, set ${index + 1}. ${parsed.error}` } as const;
      sets.push(parsed.data);
    }
    exercises.push({ entryId: entry.entryId, exerciseId: entry.exerciseId, sets });
  }
  try {
    const result = workoutPatchSchema.safeParse({
      revision,
      title: fields.title,
      notes: fields.notes,
      exercises,
      ...(fields.startedAt !== deviceTime(workout.startedAt)
        ? { startedAt: new Date(fields.startedAt).toISOString() }
        : {}),
      ...(workout.completedAt && fields.completedAt !== deviceTime(workout.completedAt)
        ? { completedAt: new Date(fields.completedAt).toISOString() }
        : {}),
    });
    return result.success
      ? ({ data: result.data } as const)
      : ({ error: result.error.issues[0]?.message ?? "Check the workout fields." } as const);
  } catch {
    return { error: "Enter valid workout times." } as const;
  }
}

interface DraftState {
  fields: DraftFields;
  units: UnitSystem;
  revision: number;
  sequence: number;
  dirty: boolean;
  conflict: boolean;
  timerEndsAt: number | null;
  edit: (recipe: (fields: DraftFields) => DraftFields) => void;
  acknowledge: (sequence: number, revision: number) => void;
  flagConflict: () => void;
  resolve: (server: Workout, retainEdits: boolean) => void;
  setTimer: (deadline: number | null) => void;
}

function readRecovery(key: string) {
  try {
    const result = recovery.safeParse(JSON.parse(localStorage.getItem(key) ?? "null"));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

export function createDraftStore(workout: Workout, ownerId: string, preferredUnits: UnitSystem) {
  const active = workout.status === "draft";
  const key = workoutStorageKey(ownerId, workout.id);
  const epoch = workoutStorageEpoch();
  const restored = active ? readRecovery(key) : undefined;
  const pending = restored?.pending;

  function persist(state: DraftState) {
    if (!active || epoch !== workoutStorageEpoch()) return;
    if (!state.dirty && (!state.timerEndsAt || state.timerEndsAt <= Date.now())) {
      clearWorkoutRecovery(ownerId, workout.id);
      return;
    }
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          ...(state.dirty
            ? { pending: { revision: state.revision, units: state.units, fields: state.fields } }
            : {}),
          ...(state.timerEndsAt ? { timerEndsAt: state.timerEndsAt } : {}),
        }),
      );
    } catch {
      /* Server draft saving still works without browser storage. */
    }
  }

  return createStore<DraftState>((set, get) => ({
    fields: pending?.fields ?? initialFields(workout, preferredUnits),
    units: pending?.units ?? preferredUnits,
    revision: pending?.revision ?? workout.revision,
    sequence: 0,
    dirty: Boolean(pending),
    conflict: Boolean(pending && pending.revision !== workout.revision),
    timerEndsAt: restored?.timerEndsAt ?? null,
    edit(recipe) {
      set((state) => ({ fields: recipe(state.fields), dirty: true, sequence: state.sequence + 1 }));
      persist(get());
    },
    acknowledge(sequence, revision) {
      set((state) => ({ revision, dirty: state.sequence !== sequence, conflict: false }));
      persist(get());
    },
    flagConflict() {
      set({ conflict: true });
    },
    resolve(server, retainEdits) {
      set((state) => ({
        revision: server.revision,
        dirty: retainEdits,
        conflict: false,
        sequence: state.sequence + 1,
        ...(!retainEdits
          ? { fields: initialFields(server, preferredUnits), units: preferredUnits }
          : {}),
      }));
      persist(get());
    },
    setTimer(deadline) {
      set({ timerEndsAt: deadline });
      persist(get());
    },
  }));
}
