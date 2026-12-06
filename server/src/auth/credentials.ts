import { createHash, randomBytes } from "node:crypto";
import type { ChangePasswordInput, ResetPasswordInput } from "@repmetrics/shared";
import bcrypt from "bcrypt";
import type { ClientSession, Connection, Types } from "mongoose";
import { ApiError } from "../http-error.ts";
import { logger } from "../logger.ts";
import { unauthorized } from "./errors.ts";
import { requireOwnerWrite } from "./evidence.ts";
import type { AuthModels } from "./models.ts";
import type { RecoveryDelivery } from "./recovery.ts";

export const bcryptCost = 12;
const resetLifetimeMs = 30 * 60 * 1000;
const resetCooldownMs = 60_000;
export const digestToken = (token: string) => createHash("sha256").update(token).digest("hex");

const invalidReset = () =>
  new ApiError(422, "INVALID_RESET_TOKEN", "This link is invalid or expired. Request a new link.");

export function createCredentialActions(
  connection: Connection,
  { User, Session, PasswordResetToken }: AuthModels,
  dummyHash: string,
  recovery?: RecoveryDelivery,
) {
  async function verify(ownerId: string, password: string) {
    const user = await User.findOne({ _id: ownerId, state: "active" })
      .select("+passwordHash")
      .lean();
    const matches = await bcrypt.compare(password, user?.passwordHash ?? dummyHash);
    if (!user) throw unauthorized();
    if (!matches) throw new ApiError(403, "INVALID_PASSWORD", "The current password is incorrect.");
    return user;
  }

  async function revoke(ownerId: Types.ObjectId, session: ClientSession) {
    await Session.updateMany(
      { ownerId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
      { session },
    );
    await PasswordResetToken.deleteMany({ ownerId }, { session });
  }

  async function changePassword(ownerId: string, input: ChangePasswordInput) {
    const user = await verify(ownerId, input.currentPassword);
    const passwordHash = await bcrypt.hash(input.password, bcryptCost);
    await connection.transaction(async (session) => {
      const result = await User.updateOne(
        { _id: user._id, state: "active", passwordHash: user.passwordHash },
        { $set: { passwordHash } },
        { session },
      );
      if (!result.matchedCount) throw unauthorized();
      await revoke(user._id, session);
    });
  }

  async function deleteAccount(ownerId: string, password: string) {
    const user = await verify(ownerId, password);
    const deletingAt = new Date();
    await connection.transaction(async (session) => {
      const result = await User.updateOne(
        { _id: user._id, state: "active", passwordHash: user.passwordHash },
        { $set: { state: "deleting", deletingAt } },
        { session },
      );
      if (!result.matchedCount) throw unauthorized();
      await revoke(user._id, session);
    });
  }

  function requestPasswordReset(email: string) {
    if (!recovery)
      throw new ApiError(503, "RECOVERY_UNAVAILABLE", "Password recovery is unavailable.");
    const send = recovery;
    async function deliver() {
      const user = await User.findOne({ emailNormalized: email, state: "active" }).lean();
      if (!user) return;
      const ownerId = user._id;
      const token = randomBytes(32).toString("base64url");
      const digest = digestToken(token);
      const created = await connection.transaction(async (session) => {
        await requireOwnerWrite(connection, ownerId, session);
        const now = Date.now();
        if (
          await PasswordResetToken.exists({
            ownerId,
            expiresAt: { $gt: new Date(now + resetLifetimeMs - resetCooldownMs) },
          }).session(session)
        )
          return false;
        await new PasswordResetToken({
          ownerId,
          digest,
          expiresAt: new Date(now + resetLifetimeMs),
        }).save({ session });
        return true;
      });
      if (!created) return;
      try {
        await send({ email, token });
      } catch {
        await PasswordResetToken.deleteOne({ ownerId, digest });
        throw new Error("Password recovery delivery failed.");
      }
    }
    // Keep the acknowledgement independent of account lookup and delivery.
    void deliver().catch(() => logger.error({ event: "password_recovery_delivery_failed" }));
  }

  async function resetPassword(input: ResetPasswordInput) {
    if (!recovery)
      throw new ApiError(503, "RECOVERY_UNAVAILABLE", "Password recovery is unavailable.");
    const digest = digestToken(input.token);
    const filter = () => ({ digest, expiresAt: { $gt: new Date() } });
    if (!(await PasswordResetToken.exists(filter()))) throw invalidReset();
    const passwordHash = await bcrypt.hash(input.password, bcryptCost);
    await connection.transaction(async (session) => {
      const reset = await PasswordResetToken.findOne(filter()).session(session).lean();
      if (!reset) throw invalidReset();
      const update = await User.updateOne(
        { _id: reset.ownerId, state: "active" },
        { $set: { passwordHash } },
        { session },
      );
      if (!update.matchedCount) throw invalidReset();
      await revoke(reset.ownerId, session);
    });
  }

  return { changePassword, deleteAccount, requestPasswordReset, resetPassword };
}
