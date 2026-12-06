import { randomBytes, randomUUID } from "node:crypto";
import { objectIdSchema } from "@repmetrics/shared";
import type {
  AuthResponse,
  LoginInput,
  PreferencesInput,
  ProfileInput,
  RegisterInput,
} from "@repmetrics/shared";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";
import type { ClientSession, Connection } from "mongoose";
import { z } from "zod";
import { ApiError } from "../http-error.ts";
import { bcryptCost, createCredentialActions, digestToken } from "./credentials.ts";
import { unauthorized } from "./errors.ts";
import { requireOwnerWrite } from "./evidence.ts";
import { createAccountExport } from "./export.ts";
import { initializeAuthModels } from "./models.ts";
import type { AuthUser } from "./models.ts";
import type { RecoveryDelivery } from "./recovery.ts";
import { serializeUser } from "./user-dto.ts";

const accessLifetimeSeconds = 600;
const sessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const refreshRaceWindowMs = 5000;
const jwtContext = { issuer: "repmetrics", audience: "repmetrics-web" };
const accessClaims = z
  .object({
    sub: objectIdSchema,
    sid: objectIdSchema,
    iat: z.int().positive(),
    exp: z.int().positive(),
  })
  .refine(({ iat, exp }) => {
    return (
      exp > iat && exp - iat <= accessLifetimeSeconds && iat <= Math.floor(Date.now() / 1000) + 5
    );
  });

export { unauthorized } from "./errors.ts";

export async function createAuthService(
  connection: Connection,
  key: Buffer,
  recovery?: RecoveryDelivery,
) {
  const models = await initializeAuthModels(connection);
  const { User, Session, RefreshToken } = models;
  const dummyHash = await bcrypt.hash(randomBytes(32).toString("base64url"), bcryptCost);
  const credentials = createCredentialActions(connection, models, dummyHash, recovery);
  const openExport = createAccountExport(connection);

  function buildSessionResponse(
    user: AuthUser,
    sessionId: Types.ObjectId,
    refreshToken: string,
    expiresAt: Date,
  ) {
    const accessToken = jwt.sign({ sid: sessionId.toString() }, key, {
      algorithm: "HS256",
      ...jwtContext,
      subject: user._id.toString(),
      jwtid: randomUUID(),
      expiresIn: accessLifetimeSeconds,
    });
    const data: AuthResponse["data"] = {
      accessToken,
      expiresInSeconds: accessLifetimeSeconds,
      user: serializeUser(user),
    };
    return { data, refreshToken, expiresAt };
  }

  async function newSession(user: AuthUser, session: ClientSession) {
    const sessionId = new Types.ObjectId();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + sessionLifetimeMs);
    const value = randomBytes(32).toString("base64url");
    const token = new RefreshToken({
      ownerId: user._id,
      sessionId,
      digest: digestToken(value),
      expiresAt,
    });
    await token.save({ session });
    await new Session({
      _id: sessionId,
      ownerId: user._id,
      currentTokenId: token._id,
      lastUsedAt: now,
      expiresAt,
    }).save({ session });
    return buildSessionResponse(user, sessionId, value, expiresAt);
  }

  async function register(input: RegisterInput) {
    const passwordHash = await bcrypt.hash(input.password, bcryptCost);
    try {
      return await connection.transaction(async (session) => {
        const user = await new User({
          emailNormalized: input.email,
          displayName: input.displayName,
          passwordHash,
        }).save({ session });
        return newSession(user, session);
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === 11000) {
        throw new ApiError(409, "REGISTRATION_CONFLICT", "Could not register with those details.");
      }
      throw error;
    }
  }

  async function login(input: LoginInput) {
    const user = await User.findOne({ emailNormalized: input.email, state: "active" })
      .select("+passwordHash")
      .lean();
    const matches = await bcrypt.compare(input.password, user?.passwordHash ?? dummyHash);
    if (!user || !matches) {
      throw new ApiError(401, "INVALID_CREDENTIALS", "The email or password is incorrect.");
    }
    return connection.transaction(async (session) => {
      await requireOwnerWrite(connection, user._id, session);
      const activeUser = await User.findOne({
        _id: user._id,
        state: "active",
        passwordHash: user.passwordHash,
      })
        .session(session)
        .lean();
      if (!activeUser) throw unauthorized();
      return newSession(activeUser, session);
    });
  }

  async function refresh(value: string) {
    const digest = digestToken(value);
    const result = await connection.transaction(async (session) => {
      const now = new Date();
      const token = await RefreshToken.findOne({ digest, expiresAt: { $gt: now } })
        .session(session)
        .lean();
      if (!token) return null;

      const familyFilter = {
        _id: token.sessionId,
        ownerId: token.ownerId,
        revokedAt: null,
        expiresAt: { $gt: now },
      };
      const family = await Session.findOne(familyFilter).session(session).lean();
      if (!family) return null;

      if (token.consumedAt) {
        if (now.getTime() - token.consumedAt.getTime() <= refreshRaceWindowMs) return "in-progress";
        await Session.updateOne(familyFilter, { $set: { revokedAt: now } }, { session });
        return null;
      }
      if (!family.currentTokenId.equals(token._id)) return null;

      await requireOwnerWrite(connection, token.ownerId, session);

      const user = await User.findOne({ _id: token.ownerId, state: "active" })
        .session(session)
        .lean();
      if (!user) return null;

      const nextTokenValue = randomBytes(32).toString("base64url");
      const nextToken = await new RefreshToken({
        ownerId: token.ownerId,
        sessionId: family._id,
        digest: digestToken(nextTokenValue),
        expiresAt: family.expiresAt,
      }).save({ session });
      await RefreshToken.updateOne(
        { _id: token._id, ownerId: token.ownerId },
        { $set: { consumedAt: now } },
        { session },
      );
      await Session.updateOne(
        familyFilter,
        { $set: { currentTokenId: nextToken._id, lastUsedAt: now } },
        { session },
      );
      return buildSessionResponse(user, family._id, nextTokenValue, family.expiresAt);
    });

    if (result === "in-progress") {
      throw new ApiError(
        409,
        "REFRESH_IN_PROGRESS",
        "A session refresh just completed. Try again.",
      );
    }
    if (!result) throw unauthorized();
    return result;
  }

  async function logout(value: string | undefined) {
    if (!value) return;
    const now = new Date();
    const token = await RefreshToken.findOne({
      digest: digestToken(value),
      expiresAt: { $gt: now },
    }).lean();
    if (!token) return;
    await Session.updateOne(
      { _id: token.sessionId, ownerId: token.ownerId, revokedAt: null },
      { $set: { revokedAt: now } },
    );
  }

  async function currentUser(value: string) {
    let claims: z.infer<typeof accessClaims>;
    try {
      claims = accessClaims.parse(
        jwt.verify(value, key, {
          algorithms: ["HS256"],
          maxAge: accessLifetimeSeconds,
          ...jwtContext,
        }),
      );
    } catch {
      throw unauthorized();
    }
    const family = await Session.exists({
      _id: claims.sid,
      ownerId: claims.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!family) throw unauthorized();
    const user = await User.findOne({ _id: claims.sub, state: "active" }).lean();
    if (!user) throw unauthorized();
    return serializeUser(user);
  }

  async function updatePreferences(ownerId: string, input: PreferencesInput) {
    const owner = { _id: ownerId, state: "active" } as const;
    const { units, timezone, theme } = input.preferences;
    const preferences = {
      ...(units ? { "preferences.units": units } : {}),
      ...(timezone ? { "preferences.timezone": timezone } : {}),
      ...(theme ? { "preferences.theme": theme } : {}),
    };
    const options = { returnDocument: "after", runValidators: true } as const;
    const user = input.completeOnboarding
      ? ((await User.findOneAndUpdate(
          { ...owner, onboardedAt: null },
          { $set: { ...preferences, onboardedAt: new Date() } },
          options,
        ).lean()) ?? (await User.findOne(owner).lean()))
      : await User.findOneAndUpdate(owner, { $set: preferences }, options).lean();

    if (!user) throw unauthorized();
    return serializeUser(user);
  }

  async function updateProfile(ownerId: string, input: ProfileInput) {
    const user = await User.findOneAndUpdate(
      { _id: ownerId, state: "active" },
      { $set: { displayName: input.displayName } },
      { returnDocument: "after", runValidators: true },
    ).lean();
    if (!user) throw unauthorized();
    return serializeUser(user);
  }

  return {
    register,
    login,
    refresh,
    logout,
    currentUser,
    updatePreferences,
    updateProfile,
    openExport,
    ...credentials,
  };
}

export type AuthService = Awaited<ReturnType<typeof createAuthService>>;
