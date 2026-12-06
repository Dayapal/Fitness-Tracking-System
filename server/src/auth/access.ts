import type { UserDto } from "@repmetrics/shared";
import type { RequestHandler } from "express";
import { ApiError } from "../http-error.ts";
import { unauthorized } from "./service.ts";
import type { AuthService } from "./service.ts";

export function requireUser(
  auth: AuthService | undefined,
): RequestHandler<Record<string, string>, unknown, unknown, unknown, { user: UserDto }> {
  return async (request, response, next) => {
    if (!auth) throw new ApiError(503, "AUTH_UNAVAILABLE", "Authentication is unavailable.");
    try {
      const access = /^Bearer ([A-Za-z0-9_.-]{1,2048})$/i.exec(
        request.get("Authorization") ?? "",
      )?.[1];
      if (!access) throw unauthorized();
      response.locals.user = await auth.currentUser(access);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401)
        response.setHeader("WWW-Authenticate", "Bearer");
      throw error;
    }
    next();
  };
}
