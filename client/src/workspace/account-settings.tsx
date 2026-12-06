import * as Dialog from "@radix-ui/react-dialog";
import { changePasswordInputSchema, deleteAccountInputSchema } from "@repmetrics/shared";
import type { ExportFormat } from "@repmetrics/shared";
import { Download } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import {
  changePassword,
  deleteAccount,
  downloadAccount,
  getAuthErrorMessage,
} from "../auth/api.ts";
import { useAuth } from "../auth/session.tsx";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { Input, Label } from "../ui/form.tsx";
import { ErrorNotice } from "../ui/states.tsx";
import { useWorkspaceAccount } from "./data.tsx";

function PasswordSettings() {
  const { accessToken } = useWorkspaceAccount();
  const { endSession } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<{ currentPassword: string; password: string; confirmation: string }>();
  const submit = handleSubmit(async ({ currentPassword, password, confirmation }) => {
    clearErrors();
    const input = changePasswordInputSchema.safeParse({ currentPassword, password });
    if (!input.success || password !== confirmation) {
      setError("root", {
        message: input.error?.issues[0]?.message ?? "The new passwords do not match.",
      });
      return;
    }
    try {
      await changePassword(input.data, accessToken);
      endSession("Password changed. Sign in with your new password.");
    } catch (error) {
      setError("root", { message: getAuthErrorMessage(error) });
    }
  });

  return (
    <Card aria-labelledby="password-settings-heading">
      <CardTitle id="password-settings-heading">Password</CardTitle>
      <p className="text-sm text-muted">Changing your password signs you out on all devices.</p>
      <form className="mt-3 space-y-4" onSubmit={submit}>
        <div>
          <Label htmlFor="current-password">Current password</Label>
          <Input
            id="current-password"
            type="password"
            className="mt-1"
            autoComplete="current-password"
            required
            {...register("currentPassword")}
          />
        </div>
        <div>
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            type="password"
            className="mt-1"
            autoComplete="new-password"
            required
            aria-describedby="new-password-help"
            {...register("password")}
          />
          <p id="new-password-help" className="mt-1 text-sm text-muted">
            Use at least 15 characters.
          </p>
        </div>
        <div>
          <Label htmlFor="confirm-password">Confirm new password</Label>
          <Input
            id="confirm-password"
            type="password"
            className="mt-1"
            autoComplete="new-password"
            required
            {...register("confirmation")}
          />
        </div>
        {errors.root && <ErrorNotice>{errors.root.message}</ErrorNotice>}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Changing…" : "Change password"}
        </Button>
      </form>
    </Card>
  );
}

function Downloads() {
  const { accessToken } = useWorkspaceAccount();
  const [busy, setBusy] = useState<ExportFormat>();
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  async function download(format: ExportFormat) {
    setMessage(undefined);
    setError(undefined);
    setBusy(format);
    try {
      await downloadAccount(format, accessToken);
      setMessage(`${format.toUpperCase()} download started.`);
    } catch (error) {
      setError(getAuthErrorMessage(error));
    } finally {
      setBusy(undefined);
    }
  }

  return (
    <Card aria-labelledby="downloads-heading">
      <CardTitle id="downloads-heading">Download your data</CardTitle>
      <p className="text-sm text-muted">
        CSV includes completed workout sessions and their sets. JSON also includes drafts, your
        profile, custom exercises, templates, and goals.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" disabled={Boolean(busy)} onClick={() => void download("csv")}>
          <Download aria-hidden="true" /> Download CSV
        </Button>
        <Button variant="secondary" disabled={Boolean(busy)} onClick={() => void download("json")}>
          <Download aria-hidden="true" /> Download JSON
        </Button>
      </div>
      {error && <ErrorNotice>{error}</ErrorNotice>}
      {(busy || message) && (
        <p role="status" className="mt-2 text-sm text-muted">
          {busy ? "Preparing your download…" : message}
        </p>
      )}
    </Card>
  );
}

function DeleteAccount() {
  const { accessToken } = useWorkspaceAccount();
  const { endSession } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<{ password: string }>();
  const submit = handleSubmit(async (values) => {
    clearErrors();
    const input = deleteAccountInputSchema.safeParse(values);
    if (!input.success) {
      setError("root", {
        message: input.error.issues[0]?.message ?? "Enter your current password.",
      });
      return;
    }
    try {
      await deleteAccount(input.data.password, accessToken);
      endSession("Account deletion started. You’re signed out.");
    } catch (error) {
      setError("root", { message: getAuthErrorMessage(error) });
    }
  });
  return (
    <Card aria-labelledby="delete-account-heading">
      <CardTitle id="delete-account-heading">Delete account</CardTitle>
      <p className="text-sm text-muted">
        Permanently remove your account and training data. Download a copy first if you want to keep
        it.
      </p>
      <Dialog.Root
        onOpenChange={(open) => {
          if (!open) reset();
        }}
      >
        <Dialog.Trigger asChild>
          <Button className="mt-3 text-error" variant="secondary">
            Delete account
          </Button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
          <Dialog.Content
            className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-1/2 rounded-xl border border-border bg-surface p-5 text-ink shadow-xl"
            onEscapeKeyDown={(event) => {
              if (isSubmitting) event.preventDefault();
            }}
            onPointerDownOutside={(event) => {
              if (isSubmitting) event.preventDefault();
            }}
          >
            <Dialog.Title className="text-lg font-semibold">Delete your account?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-muted">
              Enter your current password to permanently delete your account and sign out on all
              devices.
            </Dialog.Description>
            <form onSubmit={submit} className="mt-4 space-y-3">
              <div>
                <Label htmlFor="delete-password">Current password</Label>
                <Input
                  id="delete-password"
                  type="password"
                  className="mt-1"
                  autoComplete="current-password"
                  required
                  {...register("password")}
                />
              </div>
              {errors.root && <ErrorNotice>{errors.root.message}</ErrorNotice>}
              <div className="flex flex-wrap justify-end gap-2">
                <Dialog.Close asChild>
                  <Button variant="secondary" disabled={isSubmitting}>
                    Cancel
                  </Button>
                </Dialog.Close>
                <Button
                  type="submit"
                  variant="secondary"
                  className="text-error"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Deleting…" : "Permanently delete"}
                </Button>
              </div>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </Card>
  );
}

export function AccountSettings() {
  return (
    <div className="space-y-4">
      <PasswordSettings />
      <Downloads />
      <DeleteAccount />
    </div>
  );
}
