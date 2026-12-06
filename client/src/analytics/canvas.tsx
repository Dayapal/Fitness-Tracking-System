import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";
import { useSyncExternalStore } from "react";
import { Bar, Doughnut, Line } from "react-chartjs-2";
import { useTheme } from "../ui/theme.tsx";
import type { Plot } from "./graph.tsx";

ChartJS.register(
  ArcElement,
  BarElement,
  CategoryScale,
  Filler,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
);

const dark = {
  series: [
    "#A3E635",
    "#7DD3FC",
    "#C4B5FD",
    "#FBBF24",
    "#5EEAD4",
    "#FDA4AF",
    "#93C5FD",
    "#FDBA74",
    "#D8B4FE",
    "#BEF264",
    "#CBD5E1",
  ],
  text: "#FAFAFA",
  muted: "#A1A1AA",
  grid: "#333338",
  card: "#18181B",
  tooltip: "#09090B",
};
const light = {
  series: [
    "#365F13",
    "#0369A1",
    "#6D28D9",
    "#92400E",
    "#0F766E",
    "#9F1239",
    "#1D4ED8",
    "#9A3412",
    "#86198F",
    "#4D7C0F",
    "#475569",
  ],
  text: "#18181B",
  muted: "#52525B",
  grid: "#E4E4E7",
  card: "#FFFFFF",
  tooltip: "#F4F5F7",
};
const colorMedia = "(prefers-color-scheme: dark)";
const subscribe = (notify: () => void) => {
  const media = window.matchMedia(colorMedia);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};
const osDark = () => window.matchMedia(colorMedia).matches;

export default function Canvas({ label, plot }: { label: string; plot: Plot }) {
  const { theme } = useTheme();
  const systemDark = useSyncExternalStore(subscribe, osDark);
  const colors = theme === "dark" || (theme === "system" && systemDark) ? dark : light;
  const color = (index: number) => colors.series[index % colors.series.length] ?? colors.text;
  const base = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false as const,
    color: colors.muted,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: colors.tooltip,
        titleColor: colors.text,
        bodyColor: colors.text,
        borderColor: colors.grid,
        borderWidth: 1,
        padding: 11,
      },
    },
  };
  if (plot.type === "doughnut") {
    return (
      <>
        <div className="relative mx-auto h-52 w-full max-w-sm sm:h-60">
          <Doughnut
            aria-label={label}
            role="img"
            options={{
              ...base,
              cutout: "74%",
              plugins: {
                ...base.plugins,
                tooltip: {
                  ...base.plugins.tooltip,
                  callbacks: {
                    label: ({ label, formattedValue }) =>
                      `${label} · ${formattedValue} ${plot.unit}`,
                  },
                },
              },
            }}
            data={{
              labels: plot.labels,
              datasets: [
                {
                  data: plot.values,
                  backgroundColor: plot.labels.map((_, index) => color(index)),
                  borderColor: colors.card,
                  borderWidth: 2,
                },
              ],
            }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid place-content-center text-center text-sm font-bold tabular-nums sm:text-base"
          >
            {plot.center}
          </span>
        </div>
        <Legend items={plot.labels.map((name, index) => ({ name, color: color(index) }))} />
      </>
    );
  }
  const axes = {
    x: {
      stacked: Boolean(plot.stacked),
      grid: { display: false },
      ticks: { color: colors.muted, maxTicksLimit: 7, maxRotation: 0 },
    },
    y: {
      stacked: Boolean(plot.stacked),
      beginAtZero: plot.type === "bar" || plot.series.some(({ fill }) => fill),
      grid: { color: colors.grid },
      ticks: { color: colors.muted, maxTicksLimit: 5, ...(plot.counts ? { precision: 0 } : {}) },
      title: { display: Boolean(plot.unit), text: plot.unit, color: colors.muted },
    },
  };
  const datasets = plot.series.map((item) => ({
    label: item.label,
    data: item.data,
    borderColor: color(item.color),
    backgroundColor: item.fill ? `${color(item.color)}30` : color(item.color),
  }));
  const options = {
    ...base,
    scales: axes,
    interaction: { mode: "index" as const, intersect: false },
  };
  return (
    <>
      <div className="relative h-52 w-full min-w-0 sm:h-60">
        {plot.type === "line" ? (
          <Line
            role="img"
            aria-label={label}
            options={{
              ...options,
              spanGaps: false,
              plugins: {
                ...base.plugins,
                tooltip: {
                  ...base.plugins.tooltip,
                  callbacks: {
                    label: ({ dataset, formattedValue }) =>
                      `${dataset.label} · ${formattedValue} ${plot.unit}`,
                  },
                },
              },
            }}
            data={{
              labels: plot.labels,
              datasets: datasets.map((dataset, index) => ({
                ...dataset,
                borderWidth: 2,
                pointRadius: plot.labels.length > 45 ? 2 : 3,
                pointHoverRadius: 5,
                pointStyle: plot.series[index]?.dashed ? "rectRot" : "circle",
                borderDash: plot.series[index]?.dashed ? [5, 4] : [],
                fill: plot.series[index]?.fill ? "origin" : false,
              })),
            }}
          />
        ) : (
          <Bar
            role="img"
            aria-label={label}
            options={{
              ...options,
              plugins: {
                ...base.plugins,
                tooltip: {
                  ...base.plugins.tooltip,
                  callbacks: {
                    label: ({ dataset, formattedValue }) =>
                      `${dataset.label} · ${formattedValue} ${plot.unit}`,
                  },
                },
              },
            }}
            data={{
              labels: plot.labels,
              datasets: datasets.map((item) => ({
                ...item,
                borderRadius: plot.stacked ? 0 : 4,
                maxBarThickness: 42,
              })),
            }}
          />
        )}
      </div>
      <Legend
        items={plot.series.map((item) => ({
          name: item.label,
          color: color(item.color),
          dashed: Boolean(item.dashed),
        }))}
      />
    </>
  );
}

function Legend({ items }: { items: { name: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul aria-label="Chart legend" className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">
      {items.map(({ name, color, dashed }) => (
        <li key={name} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block w-4 shrink-0 border-t-[3px]"
            style={{ borderColor: color, borderStyle: dashed ? "dashed" : "solid" }}
          />
          {name}
        </li>
      ))}
    </ul>
  );
}
