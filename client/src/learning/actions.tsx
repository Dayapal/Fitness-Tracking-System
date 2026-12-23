import type { ExerciseDto } from "@repmetrics/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Check, Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button } from "../ui/button.tsx";
import { cn } from "../ui/classes.ts";
import { patchWorkout, startWorkout, useActiveWorkout, workoutKeys } from "../workouts/api.ts";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { useFavoriteIds, useToggleFavorite } from "./api.ts";

export function FavoriteButton({
  exerciseId,
  exerciseName,
  compact = false,
  className,
}: {
  exerciseId: string;
  exerciseName: string;
  compact?: boolean;
  className?: string;
}) {
  const favorites = useFavoriteIds();
  const toggle = useToggleFavorite();
  const saved = favorites.data?.includes(exerciseId) ?? false;

  return (
    <Button
      type="button"
      variant={saved ? "secondary" : "quiet"}
      size={compact ? "icon" : "default"}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${exerciseName} from saved` : `Save ${exerciseName}`}
      disabled={toggle.isPending}
      className={cn(saved && "border-accent/60 text-accent", className)}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggle.mutate({ exerciseId, saved });
      }}
    >
      <Bookmark className={cn("size-4", saved && "fill-current")} aria-hidden="true" />
      {!compact && (saved ? "Saved" : "Save")}
    </Button>
  );
}

function defaultSetFor(entry: ExerciseDto) {
  const base = { setId: crypto.randomUUID(), completed: false };
  if (entry.measurementType === "timed") {
    return { ...base, seconds: entry.holdSecondsDefault ?? 30 };
  }
  return { ...base, reps: 10 };
}

export function AddToWorkoutButton({
  entry,
  compact = false,
  className,
}: {
  entry: ExerciseDto;
  compact?: boolean;
  className?: string;
}) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const active = useActiveWorkout();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [added, setAdded] = useState(false);

  const mutation = useMutation({
    mutationFn: async () => {
      const current = active.data ?? (await startWorkout(accessToken, crypto.randomUUID()));
      const nextExercises = [
        ...current.exercises.map(({ entryId, exerciseId, sets }) => ({
          entryId,
          exerciseId,
          sets,
        })),
        {
          entryId: crypto.randomUUID(),
          exerciseId: entry.id,
          sets: [defaultSetFor(entry)],
        },
      ];
      return patchWorkout(accessToken, current.id, {
        revision: current.revision,
        exercises: nextExercises,
      });
    },
    onSuccess: (workout) => {
      client.setQueryData(workoutKeys.active(ownerId), workout);
      client.setQueryData(workoutKeys.detail(ownerId, workout.id), workout);
      setAdded(true);
      if (!compact) navigate("/app/workouts/active");
    },
  });

  return (
    <Button
      type="button"
      variant={compact ? "secondary" : "primary"}
      size={compact ? "default" : "default"}
      disabled={mutation.isPending}
      className={cn(compact && "min-h-9 px-2.5 text-xs", className)}
      aria-label={added ? `${entry.name} added to workout` : `Add ${entry.name} to workout`}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (added && compact) {
          navigate("/app/workouts/active");
          return;
        }
        mutation.mutate();
      }}
    >
      {added ? (
        <>
          <Check className="size-3.5" aria-hidden="true" /> {compact ? "Open draft" : "Added"}
        </>
      ) : (
        <>
          <Plus className="size-3.5" aria-hidden="true" />{" "}
          {mutation.isPending ? "Adding…" : compact ? "Add" : "Add to workout"}
        </>
      )}
    </Button>
  );
}
