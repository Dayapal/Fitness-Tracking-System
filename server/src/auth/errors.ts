import { ApiError } from "../http-error.ts";

export function unauthorized() {
  return new ApiError(401, "UNAUTHORIZED", "Sign in to continue.");
}
