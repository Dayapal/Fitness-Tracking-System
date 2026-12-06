import type { ComponentProps } from "react";
import { cn } from "./classes.ts";

const field =
  "min-h-11 w-full rounded-md border border-control bg-surface px-3 py-2 text-sm text-ink aria-invalid:border-error disabled:opacity-60";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input data-slot="input" className={cn(field, className)} {...props} />;
}

export function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return <select data-slot="select" className={cn(field, className)} {...props} />;
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return (
    <label
      data-slot="label"
      className={cn("text-sm font-semibold text-ink", className)}
      {...props}
    />
  );
}
