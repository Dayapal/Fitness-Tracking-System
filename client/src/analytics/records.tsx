import { recordKinds } from "@repmetrics/shared/analytics";
import { ArrowUpRight, Trophy } from "lucide-react";
import { Link } from "react-router";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { Label, NativeSelect } from "../ui/form.tsx";
import { EmptyState, ErrorNotice } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { useRecords } from "./api.ts";
import { PanelError, PanelLoading } from "./panels.tsx";
import { recordLabels, recordValue } from "./presentation.ts";
import { RangeControls, useAnalyticsRange } from "./range.tsx";

export function RecordsPage() {
  const filters = useAnalyticsRange();
  const {
    preferences: { units },
  } = useWorkspaceAccount();
  const timeline = filters.search.get("view") !== "best";
  const kind = recordKinds.find((item) => item === filters.search.get("kind"));
  const result = useRecords({ kind }, timeline ? filters.range : undefined);
  const records = result.data?.pages.flatMap(({ data }) => data) ?? [];
  const date = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: filters.range.timezone,
  });
  return (
    <div className="grid gap-4">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Personal records</h1>
        <p className="mt-2 text-sm text-muted">
          Best weighted performances and the workouts that earned them.
        </p>
      </header>
      <Card className="flex flex-wrap items-end justify-between gap-3 py-3">
        <div className="flex flex-wrap gap-1" role="group" aria-label="Record views">
          <Button
            variant={timeline ? "secondary" : "quiet"}
            aria-pressed={timeline}
            onClick={() => filters.update({ view: null })}
          >
            Timeline
          </Button>
          <Button
            variant={timeline ? "quiet" : "secondary"}
            aria-pressed={!timeline}
            onClick={() => filters.update({ view: "best" })}
          >
            All-time best
          </Button>
        </div>
        <Label className="w-full sm:w-52">
          Record type
          <NativeSelect
            className="mt-1"
            value={kind ?? ""}
            onChange={(event) => filters.update({ kind: event.currentTarget.value || null })}
          >
            <option value="">All record types</option>
            {recordKinds.map((value) => (
              <option key={value} value={value}>
                {recordLabels[value]}
              </option>
            ))}
          </NativeSelect>
        </Label>
      </Card>
      {timeline && <RangeControls filters={filters} />}
      {result.isPending ? (
        <PanelLoading title="personal records" />
      ) : result.isError && !result.data ? (
        <PanelError
          title="Could not load records"
          error={result.error}
          retry={() => void result.refetch()}
        />
      ) : (
        <Card aria-label={timeline ? "Record timeline" : "All-time bests"} className="space-y-3">
          <CardTitle>{timeline ? "Record timeline" : "All-time bests"}</CardTitle>
          {records.length ? (
            <ul className="divide-y divide-border">
              {records.map((record) => (
                <li
                  key={`${record.workoutId}/${record.exerciseId}/${record.kind}/${record.weightBucketGrams ?? 0}`}
                >
                  <Link
                    to={`/app/workouts/${record.workoutId}`}
                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded py-3 hover:text-accent sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                  >
                    <span className="min-w-0">
                      <span className="block font-semibold wrap-anywhere">
                        {record.exerciseName}
                      </span>
                      <span className="block text-xs text-muted">
                        {recordLabels[record.kind]} · {date.format(new Date(record.occurredAt))}
                      </span>
                    </span>
                    <strong className="self-center text-right text-sm break-words tabular-nums">
                      {recordValue(record, units)}
                    </strong>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="hidden size-4 self-center text-accent sm:block"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={Trophy}
              title="No matching records"
              description="Complete a weighted workout or change the filters."
            />
          )}
          {result.isFetchNextPageError && <ErrorNotice>Could not load more records.</ErrorNotice>}
          {result.hasNextPage && (
            <Button
              variant="secondary"
              disabled={result.isFetchingNextPage}
              onClick={() => void result.fetchNextPage()}
            >
              {result.isFetchingNextPage ? "Loading…" : "Load more records"}
            </Button>
          )}
        </Card>
      )}
    </div>
  );
}
