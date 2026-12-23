import { NavLink } from "react-router";
import { muscleLabels } from "../exercises/labels.ts";
import { cn } from "../ui/classes.ts";
import { Label, NativeSelect } from "../ui/form.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";
import { ActivityPanel } from "./activity.tsx";
import { useOverview } from "./api.ts";
import { MusclePanels } from "./muscles.tsx";
import { Comparison, Kpis, PanelError, PanelLoading, TrainingTrends } from "./panels.tsx";
import { RangeControls, useAnalyticsRange } from "./range.tsx";
import { StrengthPanel } from "./strength.tsx";
import { YogaAnalyticsPanel } from "./yoga-panel.tsx";

const sections = [
  { path: "/app/analytics", title: "Trends" },
  { path: "/app/analytics/strength", title: "Strength" },
  { path: "/app/analytics/muscles", title: "Muscles" },
];

function Header({
  title,
  description,
  filters,
  grouping = false,
}: {
  title: string;
  description: string;
  filters: ReturnType<typeof useAnalyticsRange>;
  grouping?: boolean;
}) {
  return (
    <>
      <header>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">{description}</p>
      </header>
      <nav
        aria-label="Analytics sections"
        className="flex flex-wrap items-center gap-1 border-b border-border pb-2"
      >
        {sections.map(({ path, title: text }) => (
          <NavLink
            end
            to={filters.link(path)}
            key={path}
            className={({ isActive }) =>
              cn(
                "inline-flex min-h-10 items-center rounded-md px-3 text-sm font-semibold",
                isActive ? "bg-selected text-accent" : "text-muted hover:bg-surface hover:text-ink",
              )
            }
          >
            {text}
          </NavLink>
        ))}
      </nav>
      <RangeControls filters={filters} grouping={grouping} />
    </>
  );
}

export function AnalyticsPage() {
  const filters = useAnalyticsRange();
  const {
    preferences: { units },
  } = useWorkspaceAccount();
  const { bucket } = filters;
  const report = useOverview(filters.range, bucket);
  return (
    <div className="grid min-w-0 gap-4">
      <Header
        title="Training analytics"
        description="Explore completed sessions over time and compare reporting periods."
        filters={filters}
        grouping
      />
      {report.isPending ? (
        <PanelLoading title="training trends" />
      ) : report.isError ? (
        <PanelError
          title="Could not load training trends"
          error={report.error}
          retry={() => void report.refetch()}
        />
      ) : (
        <>
          <Kpis data={report.data} units={units} />
          <TrainingTrends data={report.data} units={units} bucket={bucket} />
          <Comparison data={report.data} units={units} />
          <YogaAnalyticsPanel
            range={{
              from: report.data.range.from,
              to: report.data.range.to,
              timezone: report.data.range.timezone,
            }}
          />
        </>
      )}
    </div>
  );
}

export function StrengthPage() {
  const filters = useAnalyticsRange();
  const exercise = filters.search.get("exercise");
  const selected = exercise && /^[a-f0-9]{24}$/.test(exercise) ? exercise : undefined;
  return (
    <div className="grid min-w-0 gap-4">
      <Header
        title="Strength analytics"
        description="Follow weighted exercise performance through completed sets."
        filters={filters}
      />
      <StrengthPanel
        range={filters.range}
        {...(selected ? { exerciseId: selected } : {})}
        onExercise={(id) => filters.update({ exercise: id })}
      />
    </div>
  );
}

export function MusclesPage() {
  const filters = useAnalyticsRange();
  const groups = Object.entries(muscleLabels);
  const muscle = groups.find(([key]) => key === filters.search.get("muscle"))?.[0];
  return (
    <div className="grid min-w-0 gap-4">
      <Header
        title="Muscle analytics"
        description="Review weighted volume and how often each muscle was trained."
        filters={filters}
      />
      <Label className="w-full max-w-xs">
        Muscle group{" "}
        <NativeSelect
          className="mt-1"
          value={muscle ?? ""}
          onChange={(event) => filters.update({ muscle: event.currentTarget.value || null })}
        >
          <option value="">All muscle groups</option>
          {groups.map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </Label>
      <MusclePanels range={filters.range} {...(muscle ? { muscle } : {})} />
    </div>
  );
}

export function CalendarPage() {
  const filters = useAnalyticsRange();
  return (
    <div className="grid min-w-0 gap-4">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Workout calendar</h1>
        <p className="mt-2 text-sm text-muted">Review daily activity in your account time zone.</p>
      </header>
      <RangeControls filters={filters} />
      <ActivityPanel range={filters.range} />
    </div>
  );
}
