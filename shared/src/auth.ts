import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/);

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid email address."));
const password = z
  .string()
  .min(1, "Enter your password.")
  .max(72, "Use at most 72 UTF-8 bytes.")
  .refine((value) => new TextEncoder().encode(value).length <= 72, "Use at most 72 UTF-8 bytes.");
const newPassword = password.refine(
  (value) => [...value].length >= 15,
  "Use at least 15 characters.",
);
const displayName = z
  .string()
  .trim()
  .min(1, "Enter your name.")
  .max(80, "Use at most 80 characters.");

export const loginInputSchema = z.strictObject({ email, password });
export const registerInputSchema = loginInputSchema.extend({
  password: newPassword,
  displayName,
});
export const profileInputSchema = z.strictObject({ displayName });
export const changePasswordInputSchema = z.strictObject({
  currentPassword: password,
  password: newPassword,
});
export const forgotPasswordInputSchema = z.strictObject({ email });
export const resetPasswordInputSchema = z.strictObject({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Open the link from your password reset email."),
  password: newPassword,
});
export const deleteAccountInputSchema = z.strictObject({ password });
export const exportQuerySchema = z.strictObject({ format: z.enum(["csv", "json"]) });

export const themeSchema = z.enum(["dark", "light", "system"]);
export const unitsSchema = z.enum(["metric", "imperial"]);

export const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((value) => {
    if (/^[+-]/.test(value)) return false;
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Choose a valid time zone.");

const preferencesSchema = z.strictObject({
  units: unitsSchema,
  timezone: timezoneSchema,
  theme: themeSchema,
});

export const preferencesInputSchema = z
  .strictObject({
    preferences: preferencesSchema
      .partial()
      .refine((value) => Object.keys(value).length > 0, "Choose a preference to update."),
    completeOnboarding: z.literal(true).optional(),
  })
  .superRefine(({ completeOnboarding, preferences }, context) => {
    if (completeOnboarding && (!preferences.units || !preferences.timezone)) {
      context.addIssue({
        code: "custom",
        path: ["preferences"],
        message: "Choose weight units and a time zone to complete setup.",
      });
    }
  });

export const userSchema = z.strictObject({
  id: objectIdSchema,
  email,
  displayName: z.string().min(1).max(80),
  preferences: preferencesSchema,
  onboardedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});

export const userResponseSchema = z.strictObject({ data: userSchema });
export const authResponseSchema = z.strictObject({
  data: z.strictObject({
    accessToken: z.string().min(1),
    expiresInSeconds: z.number().int().positive(),
    user: userSchema,
  }),
});

export type LoginInput = z.infer<typeof loginInputSchema>;
export type RegisterInput = z.infer<typeof registerInputSchema>;
export type UserDto = z.infer<typeof userSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;
export type PreferencesInput = z.infer<typeof preferencesInputSchema>;
export type ProfileInput = z.infer<typeof profileInputSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordInputSchema>;
export type ExportFormat = z.infer<typeof exportQuerySchema>["format"];
export type Theme = z.infer<typeof themeSchema>;
