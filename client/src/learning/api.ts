import {
  favoriteIdsResponseSchema,
  favoriteListResponseSchema,
  favoriteWriteResponseSchema,
} from "@repmetrics/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "../auth/api.ts";
import { useWorkspaceAccount } from "../workspace/data.tsx";

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const favoriteKeys = {
  all: (ownerId: string) => ["favorites", ownerId] as const,
  ids: (ownerId: string) => ["favorites", ownerId, "ids"] as const,
  lists: (ownerId: string) => ["favorites", ownerId, "list"] as const,
};

export async function listFavoriteIds(token: string, signal?: AbortSignal) {
  const response = await request("/favorites/ids", {
    headers: bearer(token),
    ...(signal ? { signal } : {}),
  });
  return favoriteIdsResponseSchema.parse(await response.json()).data;
}

export async function listFavorites(token: string, cursor: string | null, signal: AbortSignal) {
  const params = new URLSearchParams();
  if (cursor) params.set("cursor", cursor);
  const response = await request(`/favorites?${params}`, { headers: bearer(token), signal });
  return favoriteListResponseSchema.parse(await response.json());
}

export async function addFavorite(token: string, exerciseId: string) {
  const response = await request("/favorites", {
    method: "POST",
    headers: { ...bearer(token), "Content-Type": "application/json" },
    body: JSON.stringify({ exerciseId }),
  });
  return favoriteWriteResponseSchema.parse(await response.json()).data;
}

export async function removeFavorite(token: string, exerciseId: string) {
  await request(`/favorites/${encodeURIComponent(exerciseId)}`, {
    method: "DELETE",
    headers: bearer(token),
  });
}

export function useFavoriteIds() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  return useQuery({
    queryKey: favoriteKeys.ids(ownerId),
    queryFn: ({ signal }) => listFavoriteIds(accessToken, signal),
    staleTime: 60_000,
  });
}

export function useToggleFavorite() {
  const { ownerId, accessToken } = useWorkspaceAccount();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ exerciseId, saved }: { exerciseId: string; saved: boolean }) => {
      if (saved) await removeFavorite(accessToken, exerciseId);
      else await addFavorite(accessToken, exerciseId);
      return { exerciseId, nextSaved: !saved };
    },
    onMutate: async ({ exerciseId, saved }) => {
      const key = favoriteKeys.ids(ownerId);
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<string[]>(key);
      if (previous) {
        client.setQueryData<string[]>(
          key,
          saved
            ? previous.filter((id) => id !== exerciseId)
            : previous.includes(exerciseId)
              ? previous
              : [exerciseId, ...previous],
        );
      }
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) client.setQueryData(favoriteKeys.ids(ownerId), context.previous);
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: favoriteKeys.ids(ownerId) });
      void client.invalidateQueries({ queryKey: favoriteKeys.lists(ownerId) });
    },
  });
}
