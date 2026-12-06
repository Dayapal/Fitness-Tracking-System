import { preferencesInputSchema } from "@repmetrics/shared";
import type { Theme, UserDto } from "@repmetrics/shared";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate } from "react-router";
import { getAuthErrorMessage } from "../auth/api.ts";
import { useAuth } from "../auth/session.tsx";
import { Brand } from "../ui/brand.tsx";
import { Button } from "../ui/button.tsx";
import { Card } from "../ui/card.tsx";
import { Label, NativeSelect } from "../ui/form.tsx";
import { ErrorNotice } from "../ui/states.tsx";
import { AccountSettings } from "./account-settings.tsx";

type PreferenceFields = { units: UserDto["preferences"]["units"]; timezone: string; theme: Theme };

function timezoneOptions(selected: string, local: string) {
  const list =
    typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
  return [...new Set(["UTC", selected, local, ...list])].sort((a, b) => a.localeCompare(b));
}

function PreferencesForm({ user, setup }: { user: UserDto; setup: boolean }) {
  const { savePreferences } = useAuth();
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [local] = useState(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const [zones] = useState(() => timezoneOptions(user.preferences.timezone, local));
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<PreferenceFields>({
    defaultValues: {
      ...user.preferences,
      timezone: setup && user.preferences.timezone === "UTC" ? local : user.preferences.timezone,
    },
  });

  const submit = handleSubmit(async ({ units, timezone, theme }) => {
    setSaved(false);
    setError(undefined);
    const result = preferencesInputSchema.safeParse(
      setup
        ? { preferences: { units, timezone, theme }, completeOnboarding: true }
        : { preferences: { units, timezone } },
    );
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Check your preferences.");
      return;
    }
    try {
      await savePreferences(result.data);
      setSaved(true);
    } catch (error) {
      setError(getAuthErrorMessage(error));
    }
  });

  return (
    <form className="space-y-6" onSubmit={submit} onChange={() => setSaved(false)}>
      <fieldset>
        <legend className="text-sm font-semibold">Weight units</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md border border-control px-3 text-sm font-medium has-checked:border-accent has-checked:bg-selected">
            <input type="radio" value="metric" className="accent-accent" {...register("units")} />{" "}
            Kilograms (kg)
          </label>
          <label className="flex min-h-12 cursor-pointer items-center gap-2 rounded-md border border-control px-3 text-sm font-medium has-checked:border-accent has-checked:bg-selected">
            <input type="radio" value="imperial" className="accent-accent" {...register("units")} />{" "}
            Pounds (lb)
          </label>
        </div>
      </fieldset>
      <div>
        <Label htmlFor="timezone">Time zone</Label>
        <NativeSelect
          className="mt-2"
          id="timezone"
          aria-describedby="timezone-help"
          {...register("timezone")}
        >
          {zones.map((zone) => (
            <option key={zone} value={zone}>
              {zone.replaceAll("_", " ")}
            </option>
          ))}
        </NativeSelect>
        <p id="timezone-help" className="mt-2 text-sm text-muted">
          Training days follow the time zone you select.
        </p>
      </div>
      {setup && (
        <div>
          <Label htmlFor="setup-theme">Appearance</Label>
          <NativeSelect className="mt-2" id="setup-theme" {...register("theme")}>
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </NativeSelect>
        </div>
      )}
      {error && <ErrorNotice>{error}</ErrorNotice>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving…" : setup ? "Finish setup" : "Save preferences"}
          {setup && <ArrowRight aria-hidden="true" />}
        </Button>
        {saved && !setup && (
          <p role="status" className="text-sm font-medium text-accent">
            Preferences saved
          </p>
        )}
      </div>
    </form>
  );
}

export function OnboardingPage() {
  const { state } = useAuth();
  if (state.status !== "signed-in") return null;
  if (state.session.user.onboardedAt) return <Navigate to="/app/dashboard" replace />;

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-8 sm:py-12">
      <Brand />
      <div className="mt-8">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Set up your workspace</h1>
        <p className="mt-2 text-sm text-muted">Choose the settings you want to train with.</p>
      </div>
      <Card aria-label="Training setup" className="mt-6">
        <PreferencesForm user={state.session.user} setup />
      </Card>
    </main>
  );
}

export function PreferencesPage() {
  const { state } = useAuth();
  if (state.status !== "signed-in") return null;
  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight">Preferences</h1>
      <p className="mt-2 text-sm text-muted">
        Set the weight units and time zone for your training.
      </p>
      <Card aria-label="Training preferences" className="mt-6">
        <PreferencesForm user={state.session.user} setup={false} />
      </Card>
      <div className="mt-4">
        <AccountSettings />
      </div>
    </div>
  );
}
