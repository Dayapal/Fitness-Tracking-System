import { forgotPasswordInputSchema, resetPasswordInputSchema } from "@repmetrics/shared";
import { useLayoutEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router";
import { Button } from "../ui/button.tsx";
import { Input, Label } from "../ui/form.tsx";
import { ErrorNotice } from "../ui/states.tsx";
import { getAuthErrorMessage, requestPasswordReset, resetPassword } from "./api.ts";
import { AccountPanel, accountLink } from "./pages.tsx";
import { useAuth } from "./session.tsx";

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>();
  const submit = handleSubmit(async (input) => {
    const result = forgotPasswordInputSchema.safeParse(input);
    if (!result.success) {
      setError("root", { message: result.error.issues[0]?.message ?? "Check your email address." });
      return;
    }
    try {
      await requestPasswordReset(result.data.email);
      setSent(true);
    } catch (error) {
      setError("root", { message: getAuthErrorMessage(error) });
    }
  });
  return (
    <AccountPanel title="Forgot password">
      {sent ? (
        <p role="status">
          If the address matches an account, you’ll receive a password reset link.
        </p>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          <div>
            <Label htmlFor="recovery-email">Email</Label>
            <Input
              id="recovery-email"
              type="email"
              autoComplete="email"
              className="mt-1"
              required
              {...register("email")}
            />
          </div>
          {errors.root && <ErrorNotice>{errors.root.message}</ErrorNotice>}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Requesting…" : "Request reset link"}
          </Button>
        </form>
      )}
      <p className="mt-5 text-sm">
        <Link className={accountLink} to="/login">
          Back to sign in
        </Link>
      </p>
    </AccountPanel>
  );
}

export function ResetPasswordPage() {
  const [token] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "",
  );
  const { endSession } = useAuth();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ password: string; confirmation: string }>();
  useLayoutEffect(() => {
    if (window.location.hash)
      window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);
  const submit = handleSubmit(async ({ password, confirmation }) => {
    const result = resetPasswordInputSchema.safeParse({ token, password });
    if (!result.success || password !== confirmation) {
      setError("root", {
        message: result.error?.issues[0]?.message ?? "The new passwords do not match.",
      });
      return;
    }
    try {
      await resetPassword(result.data);
      endSession("Password reset. Sign in with your new password.");
      navigate("/login", { replace: true });
    } catch (error) {
      setError("root", { message: getAuthErrorMessage(error) });
    }
  });
  return (
    <AccountPanel title="Reset password">
      {/^[A-Za-z0-9_-]{43}$/.test(token) ? (
        <form className="space-y-4" onSubmit={submit}>
          <div>
            <Label htmlFor="reset-password">New password</Label>
            <Input
              id="reset-password"
              type="password"
              autoComplete="new-password"
              className="mt-1"
              required
              aria-describedby="reset-password-help"
              {...register("password")}
            />
            <p id="reset-password-help" className="mt-1 text-sm text-muted">
              Use at least 15 characters.
            </p>
          </div>
          <div>
            <Label htmlFor="reset-confirmation">Confirm new password</Label>
            <Input
              id="reset-confirmation"
              type="password"
              autoComplete="new-password"
              className="mt-1"
              required
              {...register("confirmation")}
            />
          </div>
          {errors.root && <ErrorNotice>{errors.root.message}</ErrorNotice>}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Resetting…" : "Reset password"}
          </Button>
        </form>
      ) : (
        <ErrorNotice>Open the link from your password reset email.</ErrorNotice>
      )}
      <p className="mt-5 text-sm">
        <Link className={accountLink} to="/forgot-password">
          Request a new link
        </Link>
      </p>
    </AccountPanel>
  );
}
