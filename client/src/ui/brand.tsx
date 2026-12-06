import { Activity } from "lucide-react";
import { Link } from "react-router";
import { cn } from "./classes.ts";

export function Brand({
  to = "/",
  compact = false,
  className,
}: {
  to?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <Link
      to={to}
      aria-label="RepMetrics"
      className={cn(
        "inline-flex min-h-11 min-w-fit items-center gap-2.5 rounded-sm font-semibold tracking-tight",
        className,
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-accent text-on-accent">
        <Activity className="size-[1.15rem]" aria-hidden="true" />
      </span>
      {!compact && <span>RepMetrics</span>}
    </Link>
  );
}
