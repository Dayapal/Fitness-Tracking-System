import * as Dialog from "@radix-ui/react-dialog";
import { useMutation } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { getAuthErrorMessage } from "../auth/api.ts";
import { Button } from "../ui/button.tsx";
import { ErrorNotice } from "../ui/states.tsx";

export function PlanningHeader({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-border bg-[linear-gradient(115deg,var(--selected),var(--card)_68%)] p-4 sm:p-6">
      <div>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">{description}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function PlanningError({ error, retry }: { error: unknown; retry?: () => void }) {
  return (
    <div className="grid justify-items-start gap-2">
      <ErrorNotice>{getAuthErrorMessage(error)}</ErrorNotice>
      {retry && (
        <Button variant="secondary" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function PageMore({
  more,
  pending,
  failed,
  load,
}: {
  more: boolean;
  pending: boolean;
  failed: boolean;
  load: () => void;
}) {
  return more ? (
    <Button className="w-fit" variant="secondary" onClick={load} disabled={pending}>
      {pending ? "Loading…" : failed ? "Retry loading more" : "Load more"}
    </Button>
  ) : null;
}

export function RemoveAction({
  label,
  description,
  remove,
  onSuccess,
}: {
  label: string;
  description: string;
  remove: () => Promise<void>;
  onSuccess: () => void;
}) {
  const mutation = useMutation({ mutationFn: remove, onSuccess });
  return (
    <Dialog.Root
      onOpenChange={(open) => {
        if (open) mutation.reset();
      }}
    >
      <Dialog.Trigger asChild>
        <Button variant="quiet" className="text-error">
          {label}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content
          className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-1/2 rounded-xl border border-border bg-surface p-5 text-ink shadow-xl"
          onEscapeKeyDown={(event) => {
            if (mutation.isPending) event.preventDefault();
          }}
          onPointerDownOutside={(event) => {
            if (mutation.isPending) event.preventDefault();
          }}
        >
          <Dialog.Title className="text-lg font-semibold">{label}?</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted">{description}</Dialog.Description>
          {mutation.isError && (
            <div className="mt-3">
              <PlanningError error={mutation.error} />
            </div>
          )}
          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Dialog.Close asChild>
              <Button variant="secondary" disabled={mutation.isPending}>
                Cancel
              </Button>
            </Dialog.Close>
            <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
              {mutation.isPending ? "Deleting…" : label}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
