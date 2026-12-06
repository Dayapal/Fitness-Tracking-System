import * as Dialog from "@radix-ui/react-dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import { analyticsKey } from "../analytics/keys.ts";
import { planningKeys } from "../planning/keys.ts";
import { getAuthErrorMessage } from "../auth/api.ts";
import { Button } from "../ui/button.tsx";
import { ErrorNotice } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { deleteWorkout, workoutKeys } from "./api.ts";
import { clearWorkoutRecovery } from "./local.ts";

export function DeleteWorkout({
  id,
  revision,
  draft,
  disabled = false,
}: {
  id: string;
  revision: number;
  draft: boolean;
  disabled?: boolean;
}) {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const client = useQueryClient();
  const navigate = useNavigate();
  const remove = useMutation({
    mutationFn: () => deleteWorkout(accessToken, id, revision),
    onSuccess: () => {
      clearWorkoutRecovery(ownerId, id);
      if (draft) client.setQueryData(workoutKeys.active(ownerId), null);
      client.removeQueries({ queryKey: workoutKeys.detail(ownerId, id), exact: true });
      void client.invalidateQueries({ queryKey: workoutKeys.history(ownerId) });
      void client.invalidateQueries({ queryKey: workoutKeys.performance(ownerId) });
      if (!draft) {
        void client.invalidateQueries({ queryKey: analyticsKey(ownerId) });
        void client.invalidateQueries({ queryKey: planningKeys.evidence(ownerId) });
      }
      navigate("/app/workouts", { replace: true });
    },
  });
  const action = draft ? "Discard draft" : "Delete workout";
  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (open) remove.reset();
      }}
    >
      <Dialog.Trigger asChild>
        <Button variant="quiet" disabled={disabled}>
          <Trash2 aria-hidden="true" /> {action}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-1/2 rounded-xl border border-border bg-surface p-5 text-ink shadow-xl"
          onEscapeKeyDown={(event) => {
            if (remove.isPending) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (remove.isPending) event.preventDefault();
          }}
        >
          <Dialog.Title className="text-lg font-semibold">{action}?</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted">
            This permanently removes the saved sets and notes.
          </Dialog.Description>
          {remove.isError && (
            <div className="mt-3">
              <ErrorNotice>{getAuthErrorMessage(remove.error)}</ErrorNotice>
            </div>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="secondary" disabled={remove.isPending}>
                Cancel
              </Button>
            </Dialog.Close>
            <Button disabled={remove.isPending} onClick={() => remove.mutate()}>
              {remove.isPending ? "Removing…" : action}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
