import type { ComponentProps } from "react";
import { cn } from "./classes.ts";

export function Table({ className, ...props }: ComponentProps<"table">) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table
        data-slot="table"
        className={cn("w-full table-fixed border-collapse text-left text-sm", className)}
        {...props}
      />
    </div>
  );
}

export function TableRow({ className, ...props }: ComponentProps<"tr">) {
  return <tr className={cn("border-b border-border last:border-b-0", className)} {...props} />;
}

export function TableHead({ className, ...props }: ComponentProps<"th">) {
  return (
    <th
      className={cn("w-2/5 py-3 pr-3 font-medium wrap-anywhere text-muted", className)}
      {...props}
    />
  );
}

export function TableCell({ className, ...props }: ComponentProps<"td">) {
  return <td className={cn("py-3 font-medium wrap-anywhere text-ink", className)} {...props} />;
}
