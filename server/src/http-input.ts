import type { Request } from "express";
import { z } from "zod";
import { ApiError } from "./http-error.ts";

export function validateInput<T>(value: unknown, schema: z.ZodType<T>): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;

  const fields: Record<string, string[]> = Object.create(null);
  for (const issue of result.error.issues) {
    const name = issue.path.join(".");
    if (name) (fields[name] ??= []).push(issue.message);
  }
  throw new ApiError(422, "VALIDATION_ERROR", "Check the submitted fields.", fields);
}

export function readJson<T>(
  request: Pick<Request, "is"> & { body: unknown },
  schema: z.ZodType<T>,
): T {
  if (!request.is("application/json")) {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Use application/json for this request.");
  }
  return validateInput(request.body, schema);
}

export function idempotencyKey(request: Pick<Request, "get">) {
  const result = z.uuid().safeParse(request.get("Idempotency-Key"));
  if (!result.success)
    throw new ApiError(
      400,
      "INVALID_IDEMPOTENCY_KEY",
      "Send a UUID in the Idempotency-Key header.",
    );
  return result.data;
}

export function matchRevision(request: Pick<Request, "get">, resource: "template" | "workout") {
  const revision = /^"(\d+)"$/.exec(request.get("If-Match") ?? "")?.[1];
  if (!revision || !Number.isSafeInteger(Number(revision)))
    throw new ApiError(
      400,
      `INVALID_${resource.toUpperCase()}_REVISION`,
      `Send the quoted ${resource} revision in If-Match.`,
    );
  return Number(revision);
}
