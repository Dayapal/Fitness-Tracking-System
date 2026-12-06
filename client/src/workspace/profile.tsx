import { profileInputSchema } from "@repmetrics/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { getAuthErrorMessage } from "../auth/api.ts";
import { useAuth } from "../auth/session.tsx";
import { Button } from "../ui/button.tsx";
import { Card, CardTitle } from "../ui/card.tsx";
import { Input, Label } from "../ui/form.tsx";
import { ErrorNotice } from "../ui/states.tsx";
import { Table, TableCell, TableHead, TableRow } from "../ui/table.tsx";

export function DetailsTable({ caption, rows }: { caption: string; rows: [string, string][] }) {
  return (
    <Table>
      <caption className="sr-only">{caption}</caption>
      <tbody>
        {rows.map(([label, text]) => (
          <TableRow key={label}>
            <TableHead scope="row">{label}</TableHead>
            <TableCell>{text}</TableCell>
          </TableRow>
        ))}
      </tbody>
    </Table>
  );
}

export function ProfilePage() {
  const { state } = useAuth();
  if (state.status !== "signed-in") return null;
  const { user } = state.session;
  const joined = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: user.preferences.timezone,
  }).format(new Date(user.createdAt));

  return (
    <div className="max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight">Your account</h1>
      <Card aria-labelledby="profile-heading" className="mt-6">
        <CardTitle id="profile-heading">Profile</CardTitle>
        <DetailsTable
          caption="Account details"
          rows={[
            ["Display name", user.displayName],
            ["Email", user.email],
            ["Joined", joined],
          ]}
        />
      </Card>
      <EditProfile name={user.displayName} />
    </div>
  );
}

function EditProfile({ name }: { name: string }) {
  const { saveProfile } = useAuth();
  const [saved, setSaved] = useState(false);
  const {
    register,
    handleSubmit,
    clearErrors,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ defaultValues: { displayName: name } });
  const submit = handleSubmit(async (input) => {
    clearErrors();
    setSaved(false);
    const result = profileInputSchema.safeParse(input);
    if (!result.success) {
      setError(
        "displayName",
        { message: result.error.issues[0]?.message ?? "Enter your name." },
        { shouldFocus: true },
      );
      return;
    }
    try {
      await saveProfile(result.data);
      reset(result.data);
      setSaved(true);
    } catch (error) {
      setError("root", { message: getAuthErrorMessage(error) });
    }
  });
  return (
    <Card aria-labelledby="edit-profile-heading" className="mt-4">
      <CardTitle id="edit-profile-heading">Edit profile</CardTitle>
      <form className="mt-2 space-y-3" onSubmit={submit} onChange={() => setSaved(false)}>
        <div>
          <Label htmlFor="profile-display-name">Display name</Label>
          <Input
            id="profile-display-name"
            autoComplete="name"
            required
            maxLength={80}
            className="mt-1"
            aria-invalid={Boolean(errors.displayName)}
            aria-describedby={errors.displayName ? "profile-name-error" : undefined}
            {...register("displayName")}
          />
          {errors.displayName && (
            <p id="profile-name-error" className="mt-1 text-sm text-error">
              {errors.displayName.message}
            </p>
          )}
        </div>
        {errors.root && <ErrorNotice>{errors.root.message}</ErrorNotice>}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save profile"}
          </Button>
          {saved && (
            <p role="status" className="text-sm font-medium text-accent">
              Profile saved
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
