import { apiErrorResponseSchema, authResponseSchema, userResponseSchema } from "@repmetrics/shared";
import type {
  AuthResponse,
  ChangePasswordInput,
  ExportFormat,
  LoginInput,
  PreferencesInput,
  ProfileInput,
  RegisterInput,
  ResetPasswordInput,
} from "@repmetrics/shared";

type Session = AuthResponse["data"];

class AuthRequestError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function request(path: string, init: RequestInit = {}, timeoutMs = 10_000) {
  const timeout = AbortSignal.timeout(timeoutMs);
  const response = await fetch(`/api/v1${path}`, {
    ...init,
    credentials: "same-origin",
    signal: init.signal ? AbortSignal.any([timeout, init.signal]) : timeout,
  });
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    const error = apiErrorResponseSchema.safeParse(body);
    throw new AuthRequestError(
      response.status,
      error.success ? error.data.error.code : "REQUEST_FAILED",
      error.success ? error.data.error.message : "The request failed. Try again.",
    );
  }
  return response;
}

async function requestSession(path: string, input?: LoginInput | RegisterInput): Promise<Session> {
  const response = await request(path, {
    method: "POST",
    ...(input
      ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) }
      : {}),
  });
  const { data } = authResponseSchema.parse(await response.json());
  const profile = await request("/users/me", {
    headers: { Authorization: `Bearer ${data.accessToken}` },
  });
  const { data: user } = userResponseSchema.parse(await profile.json());
  return { ...data, user };
}

let sessionQueue: Promise<void> = Promise.resolve();

function changeSession<T>(action: () => Promise<T>): Promise<T> {
  const result = sessionQueue.then(() =>
    navigator.locks ? navigator.locks.request("repmetrics-auth", action) : action(),
  );
  sessionQueue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

let refreshInFlight: Promise<Session | null> | undefined;

export function restoreSession() {
  refreshInFlight ??= changeSession(async () => {
    for (const delay of [0, 200, 500, 1000]) {
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
      try {
        return await requestSession("/auth/refresh");
      } catch (error) {
        if (error instanceof AuthRequestError && error.status === 401) return null;
        if (!(error instanceof AuthRequestError && error.code === "REFRESH_IN_PROGRESS"))
          throw error;
      }
    }
    throw new Error("Your session could not be refreshed. Try again.");
  }).finally(() => {
    refreshInFlight = undefined;
  });
  return refreshInFlight;
}

export function login(input: LoginInput) {
  return changeSession(() => requestSession("/auth/login", input));
}

export function register(input: RegisterInput) {
  return changeSession(() => requestSession("/auth/register", input));
}

export function logout() {
  return changeSession(async () => {
    await request("/auth/logout", { method: "POST" });
  });
}

export function updateAccount(input: PreferencesInput | ProfileInput, accessToken: string) {
  return changeSession(async () => {
    const response = await request("/users/me", {
      method: "PATCH",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    return userResponseSchema.parse(await response.json()).data;
  });
}

function submitPasswordAction(path: string, data: object, accessToken?: string, method = "POST") {
  return changeSession(async () => {
    await request(path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(data),
    });
  });
}

export function changePassword(input: ChangePasswordInput, accessToken: string) {
  return submitPasswordAction("/users/me/password", input, accessToken);
}

export function deleteAccount(password: string, accessToken: string) {
  return submitPasswordAction("/users/me", { password }, accessToken, "DELETE");
}

export function requestPasswordReset(email: string) {
  return submitPasswordAction("/auth/password/forgot", { email });
}

export function resetPassword(input: ResetPasswordInput) {
  return submitPasswordAction("/auth/password/reset", input);
}

export async function downloadAccount(format: ExportFormat, accessToken: string) {
  const response = await request(
    `/users/me/export?format=${format}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
    120_000,
  );
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = `repmetrics.${format}`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function getAuthErrorMessage(error: unknown) {
  return error instanceof AuthRequestError
    ? error.message
    : "Could not reach the service. Try again.";
}

export function getRequestErrorCode(error: unknown) {
  return error instanceof AuthRequestError ? error.code : undefined;
}
