import { CircleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function LoadingState() {
  return (
    <div role="status" className="max-w-xl px-4 py-7 sm:px-0">
      <p className="text-sm font-medium text-muted">Loading workspace…</p>
      <div aria-hidden="true" className="mt-3 space-y-2 motion-safe:animate-pulse">
        <div className="h-3 w-40 rounded bg-border" />
        <div className="h-3 max-w-52 rounded bg-border" />
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
}) {
  return (
    <div className="grid min-h-56 content-center justify-items-center border border-dashed border-border bg-surface px-5 py-8 text-center">
      <span className="grid size-11 place-items-center rounded-full bg-selected text-accent">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="mt-4 font-semibold">{title}</p>
      <p className="mt-1 max-w-72 text-sm leading-relaxed text-muted">{description}</p>
    </div>
  );
}

export function ErrorNotice({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md border border-error px-3 py-2 text-sm text-error"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
