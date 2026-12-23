import type { ExerciseVideo } from "@repmetrics/shared";
import { ExternalLink, Play, VideoOff } from "lucide-react";
import { useState } from "react";
import { Button } from "../ui/button.tsx";
import { cn } from "../ui/classes.ts";

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function ExerciseVideoPlayer({
  videos,
  exerciseName,
}: {
  videos: ExerciseVideo[] | undefined;
  exerciseName: string;
}) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [loadedId, setLoadedId] = useState<string | null>(null);

  if (!videos?.length) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-lg border border-border bg-surface px-6 text-center">
        <VideoOff className="size-8 text-muted" aria-hidden="true" />
        <p className="mt-3 text-sm font-medium text-ink">No embedded video yet</p>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
          Use the step-by-step instructions and alignment cues on this page while we curate verified
          educational demonstrations for {exerciseName}.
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
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2 text-xs text-muted">
          <span className="truncate">
            <strong className="font-medium text-ink">{active.channelName}</strong> — {active.title}
          </span>
          <a
            href={active.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 text-accent underline-offset-4 hover:underline"
          >
            Watch on YouTube <ExternalLink className="size-3" aria-hidden="true" />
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
