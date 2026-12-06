import type { UserDto } from "@repmetrics/shared";
import type { AuthUser } from "./models.ts";

export function serializeUser(user: AuthUser): UserDto {
  return {
    id: user._id.toHexString(),
    email: user.emailNormalized,
    displayName: user.displayName,
    preferences: {
      units: user.preferences.units,
      timezone: user.preferences.timezone,
      theme: user.preferences.theme,
    },
    onboardedAt: user.onboardedAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}
