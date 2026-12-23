import type { ExerciseDto, ExerciseMedia } from "@repmetrics/shared";
import { Dumbbell, ExternalLink, ImageOff, Sparkles, UserCheck } from "lucide-react";
import { useState } from "react";
import { inferExerciseLibrary } from "@repmetrics/shared";
import { equipmentLabels, mediaStageLabels, muscleLabels } from "../exercises/labels.ts";
import { cn } from "../ui/classes.ts";

function VisualPlaceholder({ entry, message }: { entry: ExerciseDto; message: string }) {
  const library = inferExerciseLibrary(entry);
  const Icon = library === "yoga" ? Sparkles : library === "bodyweight" ? UserCheck : Dumbbell;
  return (
    <div
      className="flex aspect-[16/10] w-full flex-col items-center justify-center rounded-lg border border-border bg-surface px-6 text-center"
      role="img"
      aria-label={`${entry.name} visual guide placeholder`}
    >
      <div className="grid size-14 place-items-center rounded-2xl border border-border bg-selected text-accent">
        <Icon className="size-7" aria-hidden="true" />
      </div>
      <p className="mt-4 max-w-md text-sm font-semibold text-ink">
        {muscleLabels[entry.primaryMuscle]} <span aria-hidden="true">·</span>{" "}
        {entry.equipment.map((item) => equipmentLabels[item]).join(", ")}
      </p>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-muted">{message}</p>
    </div>
  );
}

export function ExerciseThumbnail({
  entry,
  showPlaceholder = false,
}: {
  entry: ExerciseDto;
  showPlaceholder?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const first = entry.media?.[0];
  if (!first || failed) {
    if (!showPlaceholder) return null;
    const library = inferExerciseLibrary(entry);
    const Icon = library === "yoga" ? Sparkles : library === "bodyweight" ? UserCheck : Dumbbell;
    return (
      <div
        className="mb-3 flex aspect-[16/10] w-full flex-col items-center justify-center rounded-lg border border-border bg-page px-4 text-center"
        aria-hidden="true"
      >
        <Icon className="size-7 text-accent/80" />
        <span className="mt-2 text-[11px] font-medium text-muted">
          {muscleLabels[entry.primaryMuscle]}
        </span>
      </div>
    );
  }
  return (
    <div className="mb-3 overflow-hidden rounded-lg border border-border bg-page">
      <div className="aspect-[16/10] w-full">
        <img
          src={first.thumbnailUrl ?? first.url}
          alt={first.alt}
          loading="lazy"
          decoding="async"
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      </div>
    </div>
  );
}

export function ExerciseMediaGallery({ entry }: { entry: ExerciseDto }) {
  const media = entry.media ?? [];
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});

  if (!media.length) {
    return (
      <VisualPlaceholder
        entry={entry}
        message="Follow the step-by-step form guide below. Original or open-license demonstration imagery will appear here once verified."
      />
    );
  }

  const active: ExerciseMedia = media[selectedIndex] ?? media[0]!;
  const hasFailed = Boolean(failedUrls[active.url]);
  const isGenerated = active.sourceType === "generated";
  const isExternalSource =
    active.sourceUrl.startsWith("https://") || active.sourceUrl.startsWith("http://");

  return (
    <div className="space-y-3">
      <figure className="overflow-hidden rounded-lg border border-border bg-surface">
        {hasFailed ? (
          <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 px-6 text-center">
            <ImageOff className="size-8 text-muted" aria-hidden="true" />
            <p className="text-sm font-medium text-ink">Image could not be loaded</p>
            <p className="max-w-sm text-xs text-muted">{active.alt}</p>
          </div>
        ) : (
          <div className="relative aspect-[16/10] w-full bg-page">
            <img
              src={active.url}
              alt={active.alt}
              loading="lazy"
              decoding="async"
              className="size-full object-contain"
              onError={() => setFailedUrls((prev) => ({ ...prev, [active.url]: true }))}
            />
          </div>
        )}
        <figcaption className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted">
          <span>
            <strong className="font-medium text-ink">{mediaStageLabels[active.stage]}</strong>{" "}
            <span aria-hidden="true">·</span> {active.attribution} ({active.license})
          </span>
          {isGenerated ? (
            <span className="rounded bg-selected px-2 py-0.5 text-[11px] font-medium text-accent">
              Original RepMetrics visual
            </span>
          ) : isExternalSource ? (
            <a
              href={active.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-accent underline-offset-4 hover:underline"
            >
              Source <ExternalLink className="size-3" aria-hidden="true" />
            </a>
          ) : null}
        </figcaption>
      </figure>

      {media.length > 1 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Movement stages">
          {media.map((item, index) => (
            <button
              key={`${item.stage}-${item.url}`}
              type="button"
              role="tab"
              aria-selected={index === selectedIndex}
              onClick={() => setSelectedIndex(index)}
              className={cn(
                "min-h-10 rounded-md border px-3 text-xs font-medium",
                index === selectedIndex
                  ? "border-accent bg-selected text-accent"
                  : "border-border bg-card text-muted hover:border-control hover:text-ink",
              )}
            >
              {index + 1}. {mediaStageLabels[item.stage]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
