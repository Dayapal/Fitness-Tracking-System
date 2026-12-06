import { createHash } from "node:crypto";
import { objectIdSchema } from "@repmetrics/shared";
import { z } from "zod";
import { ApiError } from "../http-error.ts";

const cursorSchema = z.strictObject({
  v: z.literal(1),
  scope: z.string().length(64),
  sort: z.string().max(250),
  id: objectIdSchema,
});
type Boundary = Pick<z.infer<typeof cursorSchema>, "sort" | "id">;

export function planningPage(
  query: { cursor?: string | undefined; limit: number },
  ...parts: unknown[]
) {
  const scope = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  let after: Boundary | undefined;
  if (query.cursor !== undefined) {
    try {
      if (!/^[A-Za-z0-9_-]+$/.test(query.cursor)) throw new Error("Invalid encoding");
      const body = cursorSchema.parse(
        JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8")),
      );
      if (body.scope !== scope) throw new Error("Invalid scope");
      after = body;
    } catch {
      throw new ApiError(400, "INVALID_CURSOR", "Start a new list to use these filters.");
    }
  }
  return {
    after,
    finish<T>(rows: T[], key: (row: T) => Boundary) {
      const data = rows.slice(0, query.limit);
      const last = data.at(-1);
      const nextCursor =
        rows.length > query.limit && last
          ? Buffer.from(JSON.stringify({ v: 1, scope, ...key(last) })).toString("base64url")
          : null;
      return { data, meta: { limit: query.limit, hasMore: nextCursor !== null, nextCursor } };
    },
  };
}
