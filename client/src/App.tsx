import { apiErrorResponseSchema, healthResponseSchema } from "@repmetrics/shared";
import { useEffect, useState } from "react";
import { Button } from "./ui/button.tsx";
import { Card } from "./ui/card.tsx";

type ServiceStatus = "checking" | "ready" | "unavailable" | "unreachable";

const statusText: Record<ServiceStatus, string> = {
  checking: "Checking…",
  ready: "Operational",
  unavailable: "Unavailable",
  unreachable: "Could not reach API",
};

async function checkService(path: string, signal: AbortSignal): Promise<ServiceStatus> {
  try {
    const response = await fetch(path, { signal });
    const body: unknown = await response.json();
    if (response.ok && healthResponseSchema.safeParse(body).success) return "ready";

    const failure = apiErrorResponseSchema.safeParse(body);
    if (
      response.status === 503 &&
      failure.success &&
      failure.data.error.code === "SERVICE_UNAVAILABLE"
    ) {
      return "unavailable";
    }
  } catch {
    return "unreachable";
  }

  return "unreachable";
}

function ServiceRow({ name, status }: { name: string; status: ServiceStatus }) {
  const color =
    status === "ready" ? "text-accent" : status === "checking" ? "text-muted" : "text-error";
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3">
      <dt>{name}</dt>
      <dd className={color}>{statusText[status]}</dd>
    </div>
  );
}

export function App() {
  const [api, setApi] = useState<ServiceStatus>("checking");
  const [database, setDatabase] = useState<ServiceStatus>("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = AbortSignal.timeout(5000);
    const signal = AbortSignal.any([controller.signal, timeout]);

    void checkService("/api/v1/health", signal).then((status) => {
      if (!controller.signal.aborted) setApi(status);
    });
    void checkService("/api/v1/health/ready", signal).then((status) => {
      if (!controller.signal.aborted) setDatabase(status);
    });

    return () => controller.abort();
  }, [attempt]);

  function refresh() {
    setApi("checking");
    setDatabase("checking");
    setAttempt((current) => current + 1);
  }

  return (
    <main className="min-h-dvh bg-page text-ink">
      <div className="mx-auto max-w-xl px-5 py-12 sm:px-8 sm:py-20">
        <h1 className="text-3xl font-semibold tracking-tight">System status</h1>
        <Card aria-label="Service health" className="mt-6">
          <dl aria-live="polite" className="mt-3 divide-y divide-border text-sm font-medium">
            <ServiceRow name="API" status={api} />
            <ServiceRow name="Database" status={database} />
          </dl>
          <Button
            onClick={refresh}
            disabled={api === "checking" || database === "checking"}
            className="mt-4"
          >
            Check again
          </Button>
        </Card>
      </div>
    </main>
  );
}
