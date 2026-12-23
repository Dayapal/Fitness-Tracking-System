import { getExerciseVideoButtonLabel, getExerciseVideoSearchUrl } from "@repmetrics/shared";
import type {
  ExerciseLibraryType,
  ExerciseMovementPattern,
  ExerciseVideo,
} from "@repmetrics/shared";
import { CheckCircle2, ExternalLink, Play, Search } from "lucide-react";
import { useState } from "react";
import { Button } from "../ui/button.tsx";
import { cn } from "../ui/classes.ts";

function YouTubeMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true" focusable="false">
      <rect
        x="2"
        y="5"
        width="20"
        height="14"
        rx="4"
        fill="currentColor"
        fillOpacity="0.16"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path d="M10 9.5L15.5 12L10 14.5V9.5Z" fill="currentColor" />
    </svg>
  );
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function YouTubeActionButton({
  exerciseName,
  videoUrl,
  verified,
  library,
  sanskritName,
  movementPattern,
  equipment = [],
  className,
}: {
  exerciseName: string;
  videoUrl?: string | undefined;
  verified?: boolean | undefined;
  library?: ExerciseLibraryType | undefined;
  sanskritName?: string | undefined;
  movementPattern?: ExerciseMovementPattern | undefined;
  equipment?: readonly string[] | undefined;
  className?: string | undefined;
}) {
  const meta = { library, equipment };
  const label = getExerciseVideoButtonLabel(meta);
  const href =
    videoUrl ??
    getExerciseVideoSearchUrl({
      name: exerciseName,
      sanskritName,
      library,
      equipment,
      movementPattern,
    });
  return (
    <Button asChild variant={verified ? "primary" : "secondary"} className={className}>
      <a href={href} target="_blank" rel="noopener noreferrer">
        <YouTubeMark className="size-4 shrink-0" />
        <span>{label}</span>
        <ExternalLink className="size-3.5 shrink-0 opacity-80" aria-hidden="true" />
      </a>
    </Button>
  );
}

export function ExerciseVideoPlayer({
  videos,
  exerciseName,
  library,
  sanskritName,
  movementPattern,
  equipment = [],
}: {
  videos: ExerciseVideo[] | undefined;
  exerciseName: string;
  library?: ExerciseLibraryType | undefined;
  sanskritName?: string | undefined;
  movementPattern?: ExerciseMovementPattern | undefined;
  equipment?: readonly string[] | undefined;
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const meta = { library, equipment };
  const searchUrl = getExerciseVideoSearchUrl({
    name: exerciseName,
    sanskritName,
    library,
    equipment,
    movementPattern,
  });
  const buttonLabel = getExerciseVideoButtonLabel(meta);

  if (!videos?.length) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 rounded-lg border border-border bg-surface px-6 text-center">
        <span className="grid size-12 place-items-center rounded-full border border-border bg-page text-accent">
          <YouTubeMark className="size-6" />
        </span>
        <div className="space-y-1">
          <p className="text-sm font-semibold text-ink">No embedded video yet</p>
          <p className="max-w-sm text-xs leading-relaxed text-muted">
            Open targeted YouTube results for <strong>{exerciseName}</strong> to watch coaching
            demonstrations while following the instructions below.
          </p>
        </div>
        <YouTubeActionButton
          exerciseName={exerciseName}
          verified={false}
          library={library}
          sanskritName={sanskritName}
          movementPattern={movementPattern}
          equipment={equipment}
        />
        <p className="inline-flex items-center gap-1 text-[11px] text-muted">
          <Search className="size-3" aria-hidden="true" />
          YouTube search fallback (not yet individually embedded)
        </p>
      </div>
    );
  }

  const active = videos[selectedIndex] ?? videos[0]!;
  const isLoaded = loadedId === active.videoId;

  return (
    <div className="space-y-3">
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        {isLoaded ? (
          <div className="aspect-video w-full bg-black">
            <iframe
              className="size-full"
              src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(active.videoId)}?rel=0&autoplay=1`}
              title={active.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
        ) : (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-page px-6 text-center">
            <Button
              type="button"
              onClick={() => setLoadedId(active.videoId)}
              aria-label={`Play demonstration video: ${active.title}`}
            >
              <Play className="size-4" aria-hidden="true" /> Load video
            </Button>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-ink">{active.title}</p>
              <p className="text-xs text-muted">
                {active.channelName}
                {active.durationSeconds ? ` · ${formatDuration(active.durationSeconds)}` : ""}
                {" · Privacy-enhanced YouTube embed"}
              </p>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2.5 text-xs text-muted">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            {active.verified ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded bg-selected px-2 py-0.5 text-[11px] font-medium text-accent">
                <CheckCircle2 className="size-3" aria-hidden="true" /> Verified video
              </span>
            ) : (
              <span className="inline-flex shrink-0 items-center gap-1 rounded border border-border px-2 py-0.5 text-[11px] font-medium text-muted">
                <Search className="size-3" aria-hidden="true" /> Search fallback
              </span>
            )}
            <span className="truncate">
              <strong className="font-medium text-ink">{active.channelName}</strong> —{" "}
              {active.title}
            </span>
          </span>
          <a
            href={active.verified ? active.sourceUrl : searchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 font-medium text-accent underline-offset-4 hover:underline"
          >
            <YouTubeMark className="size-3.5" /> {buttonLabel}{" "}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
        </div>
      </div>

      {videos.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {videos.map((video, index) => (
            <button
              key={video.videoId}
              type="button"
              onClick={() => {
                setSelectedIndex(index);
                setLoadedId(null);
              }}
              className={cn(
                "min-h-10 rounded-md border px-3 text-xs font-medium",
                index === selectedIndex
                  ? "border-accent bg-selected text-accent"
                  : "border-border bg-card text-muted hover:border-control hover:text-ink",
              )}
            >
              Video {index + 1}: {video.channelName}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
