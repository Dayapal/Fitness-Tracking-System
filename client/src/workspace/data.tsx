import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useAuth } from "../auth/session.tsx";

export function useWorkspaceAccount() {
  const { state } = useAuth();
  if (state.status !== "signed-in") throw new Error("The workspace requires an active account.");
  return {
    ownerId: state.session.user.id,
    accessToken: state.session.accessToken,
    preferences: state.session.user.preferences,
  };
}

export function WorkspaceData({ children }: { children: ReactNode }) {
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } }),
  );
  useEffect(() => () => client.clear(), [client]);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
