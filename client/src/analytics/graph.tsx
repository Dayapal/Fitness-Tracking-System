import { lazy, Suspense, useState } from "react";
import type { ReactNode } from "react";
import { Card, CardTitle } from "../ui/card.tsx";

const Canvas = lazy(() => import("./canvas.tsx"));
export type PlotSeries = {
  label: string;
  data: (number | null)[];
  color: number;
  dashed?: boolean;
  fill?: boolean;
};
export type Plot =
  | {
      type: "line" | "bar";
      labels: string[];
      series: PlotSeries[];
      unit: string;
      stacked?: boolean;
      counts?: boolean;
    }
  | { type: "doughnut"; labels: string[]; values: number[]; unit: string; center: string };

export function ChartSkeleton({ label = "Loading chart…" }: { label?: string }) {
  return (
    <div
      className="grid h-48 content-center gap-3 rounded-md border border-border bg-surface px-5 sm:h-56"
      role="status"
    >
      <p className="text-sm text-muted">{label}</p>
      <div aria-hidden="true" className="space-y-2 motion-safe:animate-pulse">
        <div className="h-2 w-2/5 rounded-full bg-border" />
        <div className="h-2 w-3/5 rounded-full bg-border" />
      </div>
    </div>
  );
}

export function ChartPanel({
  title,
  description,
  plot,
  empty,
  table,
  action,
  status,
}: {
  title: string;
  description: string;
  plot?: Plot | undefined;
  empty?: string;
  table?: ReactNode;
  action?: ReactNode;
  status?: ReactNode;
}) {
  return (
    <Card aria-label={title} className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
        {action}
      </div>
      {status ??
        (plot ? (
          <Suspense fallback={<ChartSkeleton />}>
            <Canvas label={title} plot={plot} />
          </Suspense>
        ) : (
          <p className="rounded-md border border-dashed border-border bg-surface px-4 py-9 text-center text-sm text-muted">
            {empty}
          </p>
        ))}
      {table && <DataDisclosure label="View chart data">{table}</DataDisclosure>}
    </Card>
  );
}

export function DataDisclosure({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="border-t border-border pt-2"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="w-fit cursor-pointer rounded text-sm font-semibold text-accent leading-9">
        {label}
      </summary>
      {open && children}
    </details>
  );
}

export function DataTable({
  title,
  headers,
  rows,
}: {
  title: string;
  headers: string[];
  rows: { id: string; cells: ReactNode[] }[];
}) {
  return (
    <div
      role="region"
      aria-label={`${title} table`}
      tabIndex={0}
      className="max-w-full overflow-auto rounded-sm"
    >
      <table className="w-full min-w-64 border-collapse text-left text-xs tabular-nums sm:text-sm">
        <caption className="sr-only">{title}</caption>
        <thead className="border-b border-border text-muted">
          <tr>
            {headers.map((head) => (
              <th key={head} scope="col" className="px-2 py-2 font-medium">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(({ id, cells }) => (
            <tr key={id}>
              <th scope="row" className="px-2 py-2 font-semibold wrap-anywhere">
                {cells[0]}
              </th>
              {cells.slice(1).map((value, index) => (
                <td key={index} className="px-2 py-2 wrap-anywhere">
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
