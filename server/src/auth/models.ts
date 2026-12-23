import { Schema } from "mongoose";
import type { Connection, InferSchemaType, Types } from "mongoose";

const preferences = new Schema(
  {
    units: { type: String, enum: ["metric", "imperial"], default: "metric", required: true },
    timezone: { type: String, default: "UTC", required: true, maxlength: 100 },
    theme: { type: String, enum: ["dark", "light", "system"], default: "system", required: true },
  } as const,
  { _id: false },
);

const userSchema = new Schema(
  {
    emailNormalized: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    passwordHash: { type: String, required: true, select: false },
    preferences: { type: preferences, required: true, default: () => ({}) },
    role: { type: String, enum: ["user", "admin"], default: "user", required: true },
    state: { type: String, enum: ["active", "deleting"], default: "active", required: true },
    deletingAt: Date,
    writeRevision: { type: Number, min: 0, default: 0 },
    onboardedAt: { type: Date, default: null },
    evidenceRevision: { type: Number, min: 0, default: 0 },
    achievementRevision: { type: Number, min: 0 },
  } as const,
  { collection: "users", timestamps: true },
);
userSchema.index({ emailNormalized: 1 }, { unique: true });
userSchema.index({ state: 1, deletingAt: 1, _id: 1 });

const sessionSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    currentTokenId: { type: Schema.Types.ObjectId, required: true },
    lastUsedAt: { type: Date, required: true },
  } as const,
  { collection: "authSessions", timestamps: true },
);
sessionSchema.index({ ownerId: 1, revokedAt: 1 });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const refreshTokenSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    sessionId: { type: Schema.Types.ObjectId, required: true },
    digest: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
    expiresAt: { type: Date, required: true },
    consumedAt: { type: Date, default: null },
  } as const,
  { collection: "refreshTokens", timestamps: true },
);
refreshTokenSchema.index({ digest: 1 }, { unique: true });
refreshTokenSchema.index({ ownerId: 1, sessionId: 1 });
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const passwordResetTokenSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true },
    digest: { type: String, required: true, match: /^[a-f0-9]{64}$/ },
    expiresAt: { type: Date, required: true },
  } as const,
  { collection: "passwordResetTokens", timestamps: true },
);
passwordResetTokenSchema.index({ digest: 1 }, { unique: true });
passwordResetTokenSchema.index({ ownerId: 1, expiresAt: -1 });
passwordResetTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type AuthUser = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };

export async function initializeAuthModels(connection: Connection) {
  const User = connection.model("User", userSchema);
  const Session = connection.model("AuthSession", sessionSchema);
  const RefreshToken = connection.model("RefreshToken", refreshTokenSchema);
  const PasswordResetToken = connection.model("PasswordResetToken", passwordResetTokenSchema);

  for (const model of [User, Session, RefreshToken, PasswordResetToken]) {
    await model.createCollection();
    await model.createIndexes();
  }

  return { User, Session, RefreshToken, PasswordResetToken };
}

export type AuthModels = Awaited<ReturnType<typeof initializeAuthModels>>;
