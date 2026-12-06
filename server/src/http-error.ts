import type { ApiErrorResponse } from "@repmetrics/shared";
import type { Response } from "express";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string[]> | undefined;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function deniedOrigin() {
  return new ApiError(403, "ORIGIN_DENIED", "The request origin is not allowed.");
}

export function sendError(
  response: Response,
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string[]>,
) {
  const body: ApiErrorResponse = {
    error: {
      code,
      message,
      requestId: String(response.getHeader("X-Request-Id")),
      ...(fieldErrors && Object.keys(fieldErrors).length ? { fieldErrors } : {}),
    },
  };
  return response.status(status).json(body);
}
