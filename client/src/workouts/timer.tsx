import { Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "../ui/button.tsx";
import { Input } from "../ui/form.tsx";

export function RestTimer({
  deadline,
  onChange,
}: {
  deadline: number | null;
  onChange: (deadline: number | null) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [seconds, setSeconds] = useState("90");
  useEffect(() => {
    if (deadline === null) return;
    const refresh = () => {
      const current = Date.now();
      setNow(current);
      if (current >= deadline) clearInterval(interval);
    };
    const interval = setInterval(refresh, 250);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [deadline]);
  const remaining = deadline === null ? 0 : Math.max(0, Math.ceil((deadline - now) / 1000));
  const countdown = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")}`;
  const duration = Number(seconds);
  const valid = Number.isInteger(duration) && duration >= 1 && duration <= 3600;

  return (
    <section
      aria-label="Rest timer"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border bg-card p-3 sm:px-4"
    >
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Timer aria-hidden="true" className="size-4 text-accent" /> Rest timer
      </div>
      {deadline !== null && (
        <span
          className="text-sm font-semibold tabular-nums"
          role={remaining === 0 ? "status" : "timer"}
        >
          {remaining === 0 ? "Rest complete" : countdown}
        </span>
      )}
      <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
        <Input
          type="number"
          min={1}
          max={3600}
          value={seconds}
          onChange={(event) => setSeconds(event.target.value)}
          aria-label="Timer seconds"
          className="w-24 tabular-nums"
        />
        <Button
          variant="secondary"
          disabled={!valid}
          onClick={() => {
            const start = Date.now();
            setNow(start);
            onChange(start + duration * 1000);
          }}
        >
          {remaining > 0 ? "Restart timer" : "Start timer"}
        </Button>
        {deadline !== null && (
          <Button variant="quiet" onClick={() => onChange(null)}>
            {remaining > 0 ? "Stop timer" : "Reset timer"}
          </Button>
        )}
      </div>
    </section>
  );
}

export function formatDuration(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return hours ? `${hours}h ${minutes}m` : minutes ? `${minutes}m ${remainder}s` : `${remainder}s`;
}
