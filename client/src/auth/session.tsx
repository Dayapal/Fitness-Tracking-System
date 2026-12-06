import type {
  AuthResponse,
  LoginInput,
  PreferencesInput,
  ProfileInput,
  RegisterInput,
} from "@repmetrics/shared";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { clearOtherWorkoutRecovery } from "../workouts/local.ts";
import { login, logout, register, restoreSession, updateAccount } from "./api.ts";

type SessionState =
  | { status: "checking" | "unavailable" }
  | { status: "signed-out"; notice?: string }
  | { status: "signed-in"; session: AuthResponse["data"] };

interface AuthContext {
  state: SessionState;
  signIn: (input: LoginInput) => Promise<void>;
  createAccount: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  endSession: (notice?: string) => void;
  savePreferences: (input: PreferencesInput) => Promise<void>;
  saveProfile: (input: ProfileInput) => Promise<void>;
  retry: () => void;
}

const Auth = createContext<AuthContext | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ status: "checking" });
  const [attempt, setAttempt] = useState(0);
  const authRevision = useRef(0);
  const channel = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const opened = new BroadcastChannel("repmetrics-auth");
    channel.current = opened;
    opened.onmessage = (event: MessageEvent<unknown>) => {
      if (event.data === "signed-out") {
        clearOtherWorkoutRecovery();
        authRevision.current += 1;
        setState({ status: "signed-out" });
      }
    };
    return () => {
      channel.current = null;
      opened.close();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const revision = authRevision.current;
    void restoreSession().then(
      (session) => {
        if (active && revision === authRevision.current) {
          clearOtherWorkoutRecovery(session?.user.id);
          setState(session ? { status: "signed-in", session } : { status: "signed-out" });
        }
      },
      () => {
        if (active && revision === authRevision.current) setState({ status: "unavailable" });
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const accessToken = state.status === "signed-in" ? state.session.accessToken : null;
  const expiresInSeconds = state.status === "signed-in" ? state.session.expiresInSeconds : 0;
  useEffect(() => {
    if (!accessToken) return;
    const timer = setTimeout(
      () => setAttempt((current) => current + 1),
      Math.max(0, expiresInSeconds - 30) * 1000,
    );
    return () => clearTimeout(timer);
  }, [accessToken, expiresInSeconds]);

  function endSession(notice?: string) {
    clearOtherWorkoutRecovery();
    authRevision.current += 1;
    setState({ status: "signed-out", ...(notice ? { notice } : {}) });
    channel.current?.postMessage("signed-out");
  }

  async function saveAccount(input: PreferencesInput | ProfileInput) {
    if (state.status !== "signed-in") throw new Error("Sign in to update your account.");
    const revision = authRevision.current;
    const user = await updateAccount(input, state.session.accessToken);
    if (revision !== authRevision.current) return;
    setState((current) =>
      current.status === "signed-in" && current.session.user.id === user.id
        ? { ...current, session: { ...current.session, user } }
        : current,
    );
  }

  const value: AuthContext = {
    state,
    async signIn(input) {
      const session = await login(input);
      clearOtherWorkoutRecovery(session.user.id);
      setState({ status: "signed-in", session });
    },
    async createAccount(input) {
      const session = await register(input);
      clearOtherWorkoutRecovery(session.user.id);
      setState({ status: "signed-in", session });
    },
    async signOut() {
      await logout();
      endSession();
    },
    endSession,
    savePreferences: saveAccount,
    saveProfile: saveAccount,
    retry() {
      setState({ status: "checking" });
      setAttempt((current) => current + 1);
    },
  };

  return <Auth.Provider value={value}>{children}</Auth.Provider>;
}

export function useAuth() {
  const context = useContext(Auth);
  if (!context) throw new Error("Missing authentication provider.");
  return context;
}
