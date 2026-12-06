import { loginInputSchema, registerInputSchema } from "@repmetrics/shared";
import type { ReactNode } from "react";
import { useForm } from "react-hook-form";
import { Link, Navigate, Outlet } from "react-router";
import { Brand } from "../ui/brand.tsx";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { Input, Label } from "../ui/form.tsx";
import { ErrorNotice } from "../ui/states.tsx";
import { getAuthErrorMessage } from "./api.ts";
import { useAuth } from "./session.tsx";

export const accountLink =
  "font-medium text-accent underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent";

export function AccountPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-page text-ink">
      <div className="mx-auto max-w-lg px-5 py-10 sm:px-8 sm:py-16">
        <Brand />
        <Card aria-labelledby="account-title" className="mt-8 sm:p-7">
          <h1 id="account-title" className="text-2xl font-semibold tracking-tight">
            {title}
          </h1>
          <div className="mt-5">{children}</div>
        </Card>
      </div>
    </main>
  );
}

function CheckingSession() {
  return (
    <AccountPanel title="Your account">
      <p role="status" className="text-sm text-muted">
        Checking your session…
      </p>
    </AccountPanel>
  );
}

type Fields = { displayName: string; email: string; password: string };

export function AuthForm({ registering }: { registering: boolean }) {
  const auth = useAuth();
  const accountNotice = auth.state.status === "signed-out" ? auth.state.notice : undefined;
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<Fields>();

  if (auth.state.status === "checking") return <CheckingSession />;
  if (auth.state.status === "signed-in") return <Navigate to="/app" replace />;

  const action = registering ? "Create account" : "Sign in";
  const submit = handleSubmit(async ({ displayName, email, password }) => {
    clearErrors();
    try {
      const registration = registering
        ? registerInputSchema.safeParse({ displayName, email, password })
        : null;
      const login = registering ? null : loginInputSchema.safeParse({ email, password });
      const issues = registration?.error?.issues ?? login?.error?.issues;
      if (issues) {
        for (const issue of issues) {
          const field = issue.path[0];
          if (field === "displayName" || field === "email" || field === "password") {
            setError(field, { message: issue.message }, { shouldFocus: true });
          }
        }
        return;
      }
      if (registration?.success) await auth.createAccount(registration.data);
      if (login?.success) await auth.signIn(login.data);
    } catch (error) {
      setError("root", { message: getAuthErrorMessage(error) });
    }
  });

  return (
    <AccountPanel title={action}>
      {!registering && accountNotice && (
        <p role="status" className="mb-4 text-sm font-medium text-accent">
          {accountNotice}
        </p>
      )}
      <form className="space-y-4" onSubmit={submit} noValidate>
        {registering && (
          <div>
            <Label htmlFor="displayName">Display name</Label>
            <Input
              id="displayName"
              className="mt-2"
              autoComplete="name"
              required
              aria-invalid={Boolean(errors.displayName)}
              aria-describedby={errors.displayName ? "displayName-error" : undefined}
              {...register("displayName")}
            />
            {errors.displayName && (
              <p id="displayName-error" className="mt-1 text-sm text-error">
                {errors.displayName.message}
              </p>
            )}
          </div>
        )}
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            className="mt-2"
            autoComplete="username"
            required
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            {...register("email")}
          />
          {errors.email && (
            <p id="email-error" className="mt-1 text-sm text-error">
              {errors.email.message}
            </p>
          )}
        </div>
        <div>
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            className="mt-2"
            autoComplete={registering ? "new-password" : "current-password"}
            required
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? "password-error" : registering ? "password-help" : undefined
            }
            {...register("password")}
          />
          {errors.password ? (
            <p id="password-error" className="mt-1 text-sm text-error">
              {errors.password.message}
            </p>
          ) : (
            registering && (
              <p id="password-help" className="mt-1 text-sm text-muted">
                Use at least 15 characters.
              </p>
            )
          )}
        </div>
        {errors.root && <ErrorNotice>{errors.root.message}</ErrorNotice>}
        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? "Please wait…" : action}
        </Button>
      </form>
      {!registering && (
        <p className="mt-4 text-sm">
          <Link className={accountLink} to="/forgot-password">
            Forgot password?
          </Link>
        </p>
      )}
      <p className="mt-5 text-sm text-muted">
        {registering ? "Already registered? " : "New to RepMetrics? "}
        <Link className={accountLink} to={registering ? "/login" : "/register"}>
          {registering ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </AccountPanel>
  );
}

export function RequireAccount() {
  const auth = useAuth();
  switch (auth.state.status) {
    case "checking":
      return <CheckingSession />;
    case "signed-out":
      return <Navigate to="/login" replace />;
    case "unavailable":
      return (
        <AccountPanel title="Your account">
          <ErrorNotice>Your session could not be verified.</ErrorNotice>
          <Button onClick={auth.retry} className="mt-4">
            Try again
          </Button>
          <Link className={`${accountLink} ml-4 text-sm`} to="/login">
            Sign in
          </Link>
        </AccountPanel>
      );
    case "signed-in":
      return <Outlet />;
  }
}
