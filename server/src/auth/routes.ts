import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  changePasswordInputSchema,
  deleteAccountInputSchema,
  exportQuerySchema,
  forgotPasswordInputSchema,
  loginInputSchema,
  preferencesInputSchema,
  profileInputSchema,
  registerInputSchema,
  resetPasswordInputSchema,
} from "@repmetrics/shared";
import { parseCookie } from "cookie";
import { Router } from "express";
import type { CookieOptions, Request, RequestHandler, Response } from "express";
import { rateLimit } from "express-rate-limit";
import type { Options as RateLimitOptions } from "express-rate-limit";
import { ApiError, deniedOrigin, sendError } from "../http-error.ts";
import { readJson, validateInput } from "../http-input.ts";
import { requireUser } from "./access.ts";
import { unauthorized } from "./service.ts";
import type { AuthService } from "./service.ts";

export interface AuthRouteOptions {
  origin: string;
  service: AuthService;
}

function authLimiter(
  identifier: string,
  limit: number,
  windowMs: number,
  overrides?: Partial<RateLimitOptions>,
) {
  return rateLimit({
    identifier,
    limit,
    windowMs,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    // Express trusts only configured proxies and does not use the Forwarded header.
    validate: { xForwardedForHeader: false, forwardedHeader: false },
    handler: (_request, response) => {
      sendError(response, 429, "RATE_LIMITED", "Too many requests. Try again later.");
    },
    ...overrides,
  });
}

const parsedLogin = (request: Request) => loginInputSchema.safeParse(request.body);

export function createAuthRoutes(options: AuthRouteOptions | undefined) {
  const router = Router();
  const secure = options?.origin.startsWith("https://") ?? false;
  const cookieName = secure ? "__Secure-repmetrics_refresh" : "repmetrics_refresh";
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/v1/auth",
  };

  function service() {
    if (!options) throw new ApiError(503, "AUTH_UNAVAILABLE", "Authentication is unavailable.");
    return options.service;
  }

  function readCookie(request: Request) {
    const value = parseCookie(request.get("Cookie") ?? "")[cookieName];
    return value && /^[A-Za-z0-9_-]{43}$/.test(value) ? value : undefined;
  }

  function issueCookie(response: Response, value: string, expires: Date) {
    response.cookie(cookieName, value, { ...cookieOptions, expires });
  }

  const requireOrigin: RequestHandler = (request, _response, next) => {
    service();
    if (request.get("Origin") !== options?.origin) {
      throw deniedOrigin();
    }
    next();
  };

  const requireAccount = requireUser(options?.service);

  router.post(
    "/auth/register",
    requireOrigin,
    authLimiter("registration", 8, 15 * 60_000),
    async (request, response) => {
      const result = await service().register(readJson(request, registerInputSchema));
      issueCookie(response, result.refreshToken, result.expiresAt);
      response.status(201).json({ data: result.data });
    },
  );

  router.post(
    "/auth/login",
    requireOrigin,
    authLimiter("login", 10, 15 * 60_000),
    authLimiter("login-account", 12, 15 * 60_000, {
      skip: (request) => !parsedLogin(request).success,
      keyGenerator: (request) => {
        const input = parsedLogin(request);
        return input.success ? createHash("sha256").update(input.data.email).digest("hex") : "";
      },
      skipSuccessfulRequests: true,
    }),
    async (request, response) => {
      const result = await service().login(readJson(request, loginInputSchema));
      issueCookie(response, result.refreshToken, result.expiresAt);
      response.json({ data: result.data });
    },
  );

  router.post(
    "/auth/refresh",
    requireOrigin,
    authLimiter("refresh", 60, 60_000),
    async (request, response) => {
      const cookie = readCookie(request);
      if (!cookie) throw unauthorized();
      const result = await service().refresh(cookie);
      issueCookie(response, result.refreshToken, result.expiresAt);
      response.json({ data: result.data });
    },
  );

  router.post(
    "/auth/logout",
    requireOrigin,
    authLimiter("logout", 60, 60_000),
    async (request, response) => {
      await service().logout(readCookie(request));
      response.clearCookie(cookieName, cookieOptions).status(204).end();
    },
  );

  router.post(
    "/auth/password/forgot",
    requireOrigin,
    authLimiter("password-recovery", 5, 15 * 60_000),
    (request, response) => {
      service().requestPasswordReset(readJson(request, forgotPasswordInputSchema).email);
      response.status(202).end();
    },
  );

  router.post(
    "/auth/password/reset",
    requireOrigin,
    authLimiter("password-reset", 10, 15 * 60_000),
    async (request, response) => {
      await service().resetPassword(readJson(request, resetPasswordInputSchema));
      response.clearCookie(cookieName, cookieOptions).status(204).end();
    },
  );

  router.get("/users/me", requireAccount, (_request, response) => {
    response.json({ data: response.locals.user });
  });
  router.patch("/users/me", requireAccount, async (request, response) => {
    const ownerId = response.locals.user.id;
    const body: unknown = request.body;
    const user =
      body && typeof body === "object" && Object.hasOwn(body, "displayName")
        ? await service().updateProfile(ownerId, readJson(request, profileInputSchema))
        : await service().updatePreferences(ownerId, readJson(request, preferencesInputSchema));
    response.json({ data: user });
  });

  router.post(
    "/users/me/password",
    requireOrigin,
    requireAccount,
    authLimiter("password-change", 8, 15 * 60_000),
    async (request, response) => {
      await service().changePassword(
        response.locals.user.id,
        readJson(request, changePasswordInputSchema),
      );
      response.clearCookie(cookieName, cookieOptions).status(204).end();
    },
  );

  router.get("/users/me/export", requireAccount, async (request, response) => {
    const { format } = validateInput(request.query, exportQuerySchema);
    const exportFile = await service().openExport(response.locals.user.id, format);
    try {
      response.attachment(`repmetrics.${format}`);
      await pipeline(Readable.from(exportFile.content), response);
    } finally {
      await exportFile.close();
    }
  });

  router.delete(
    "/users/me",
    requireOrigin,
    requireAccount,
    authLimiter("account-deletion", 8, 15 * 60_000),
    async (request, response) => {
      const { password } = readJson(request, deleteAccountInputSchema);
      await service().deleteAccount(response.locals.user.id, password);
      response
        .clearCookie(cookieName, cookieOptions)
        .status(202)
        .json({ data: { status: "deleting" } });
    },
  );

  return router;
}
