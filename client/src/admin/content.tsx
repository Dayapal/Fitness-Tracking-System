import { exerciseListResponseSchema, exerciseResponseSchema } from "@repmetrics/shared";
import type { ExerciseDto } from "@repmetrics/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { getAuthErrorMessage, request } from "../auth/api.ts";
import { libraryLabels } from "../exercises/labels.ts";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { ErrorNotice, LoadingState } from "../ui/states.tsx";
import { useWorkspaceAccount } from "../workspace/data.tsx";

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export function AdminContentPage() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const client = useQueryClient();

  const query = useQuery({
    queryKey: ["admin", ownerId, "content"],
    queryFn: async ({ signal }) => {
      const response = await request("/admin/content/exercises", {
        headers: bearer(accessToken),
        signal,
      });
      return exerciseListResponseSchema.omit({ meta: true }).parse(await response.json()).data;
    },
    retry: false,
  });

  const togglePublish = useMutation({
    mutationFn: async (entry: ExerciseDto) => {
      const response = await request(`/admin/content/exercises/${encodeURIComponent(entry.id)}`, {
        method: "PATCH",
        headers: { ...bearer(accessToken), "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: entry.isPublished === false ? true : false }),
      });
      return exerciseResponseSchema.parse(await response.json()).data;
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["admin", ownerId, "content"] });
    },
  });

  if (query.isPending) return <LoadingState />;
  if (query.isError) {
    return (
      <Card className="mx-auto max-w-xl space-y-3 text-center">
        <ShieldAlert className="mx-auto size-10 text-error" aria-hidden="true" />
        <h1 className="text-xl font-semibold">Administrator access required</h1>
        <p className="text-sm text-muted">
          Content management routes are restricted by RBAC to authorized administrator accounts.
        </p>
        <ErrorNotice>{getAuthErrorMessage(query.error)}</ErrorNotice>
      </Card>
    );
  }

  const total = query.data.length;
  const withImages = query.data.filter((entry) => (entry.media?.length ?? 0) > 0).length;
  const withVideos = query.data.filter((entry) =>
    entry.videos?.some((video) => video.verified),
  ).length;
  const publishedCount = query.data.filter((entry) => entry.isPublished !== false).length;

  return (
    <div className="space-y-5">
      <header className="border-b border-border pb-4">
        <p className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
          <ShieldCheck className="size-3.5" aria-hidden="true" /> Admin Content Management
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">Catalog Publishing & Attribution</h1>
        <p className="mt-1 text-sm text-muted">
          Manage publication status and verify media attribution across {total} shared catalog
          entries.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-muted">Published</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">
            {publishedCount}/{total}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">With verified images</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{withImages}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Missing images</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{total - withImages}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted">Verified YouTube videos</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{withVideos}</p>
        </Card>
      </div>

      {togglePublish.isError && (
        <ErrorNotice>{getAuthErrorMessage(togglePublish.error)}</ErrorNotice>
      )}

      <Card>
        <CardTitle className="mb-3">Shared exercises & yoga poses</CardTitle>
        <div className="divide-y divide-border">
          {query.data.map((entry) => {
            const published = entry.isPublished !== false;
            const verifiedVideoCount = entry.videos?.filter((video) => video.verified).length ?? 0;
            return (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{entry.name}</p>
                  <p className="text-xs text-muted">
                    {entry.library ? libraryLabels[entry.library] : "Gym"} ·{" "}
                    {entry.media?.length ?? 0} verified{" "}
                    {(entry.media?.length ?? 0) === 1 ? "image" : "images"} ·{" "}
                    {verifiedVideoCount > 0
                      ? `${verifiedVideoCount} verified video${verifiedVideoCount === 1 ? "" : "s"}`
                      : "YouTube search fallback"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant={published ? "secondary" : "primary"}
                  disabled={togglePublish.isPending}
                  onClick={() => togglePublish.mutate(entry)}
                >
                  {published ? "Published (hide)" : "Hidden (publish)"}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
