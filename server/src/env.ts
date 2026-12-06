import { isIP } from "node:net";
import { z } from "zod";

const browserOrigin = z.string().refine((value) => {
  try {
    const url = new URL(value);
    return (
      url.origin === value &&
      (url.protocol === "https:" ||
        (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
    );
  } catch {
    return false;
  }
});

function proxyAddress(value: string) {
  if (value.includes("%")) return false;
  const [address, prefix, extra] = value.split("/");
  const version = isIP(address ?? "");
  return (
    version !== 0 &&
    extra === undefined &&
    (prefix === undefined ||
      (/^[1-9]\d{0,2}$/.test(prefix) && Number(prefix) <= (version === 4 ? 32 : 128)))
  );
}

const environmentSchema = z
  .strictObject({
    API_HOST: z.string().trim().min(1).default("127.0.0.1"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
    MONGODB_URI: z
      .union([z.literal(""), z.string().regex(/^mongodb(?:\+srv)?:\/\/[^\s]+$/)])
      .optional(),
    APP_ORIGIN: browserOrigin.optional(),
    AUTH_JWT_SECRET: z
      .string()
      .regex(/^[A-Za-z0-9_-]{43,128}$/)
      .refine((value) => {
        const decoded = Buffer.from(value, "base64url");
        return decoded.length >= 32 && decoded.toString("base64url") === value;
      }, "Use a canonical base64url signing key of at least 32 bytes.")
      .optional(),
    TRUSTED_PROXY_CIDRS: z
      .string()
      .trim()
      .max(600)
      .transform((value) => (value ? value.split(",").map((entry) => entry.trim()) : []))
      .pipe(
        z.array(z.string().refine(proxyAddress, "Use explicit IP addresses or CIDRs.")).max(16),
      ),
    RESEND_API_KEY: z
      .string()
      .regex(/^re_[A-Za-z0-9_-]+$/)
      .optional(),
    RECOVERY_FROM_EMAIL: z.email().max(254).optional(),
    production: z.boolean(),
  })
  .superRefine((environment, context) => {
    if (environment.RESEND_API_KEY || environment.RECOVERY_FROM_EMAIL) {
      for (const path of ["APP_ORIGIN", "RESEND_API_KEY", "RECOVERY_FROM_EMAIL"] as const)
        if (!environment[path])
          context.addIssue({ code: "custom", path: [path], message: "Required for recovery" });
    }
    if (!environment.APP_ORIGIN && !environment.AUTH_JWT_SECRET) return;
    if (
      !environment.APP_ORIGIN ||
      (environment.production && !environment.APP_ORIGIN.startsWith("https://"))
    ) {
      context.addIssue({ code: "custom", path: ["APP_ORIGIN"], message: "Invalid browser origin" });
    }
    if (!environment.AUTH_JWT_SECRET) {
      context.addIssue({
        code: "custom",
        path: ["AUTH_JWT_SECRET"],
        message: "Required for authentication",
      });
    }
    if (!environment.MONGODB_URI) {
      context.addIssue({
        code: "custom",
        path: ["MONGODB_URI"],
        message: "Required for authentication",
      });
    }
  });

export function readEnvironment(source: NodeJS.ProcessEnv) {
  const result = environmentSchema.safeParse({
    API_HOST: source.API_HOST,
    API_PORT: source.API_PORT,
    MONGODB_URI: source.MONGODB_URI?.trim(),
    APP_ORIGIN: source.APP_ORIGIN?.trim() || undefined,
    AUTH_JWT_SECRET: source.AUTH_JWT_SECRET?.trim() || undefined,
    TRUSTED_PROXY_CIDRS: source.TRUSTED_PROXY_CIDRS ?? "",
    RESEND_API_KEY: source.RESEND_API_KEY?.trim() || undefined,
    RECOVERY_FROM_EMAIL: source.RECOVERY_FROM_EMAIL?.trim() || undefined,
    production: source.NODE_ENV === "production",
  });

  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path[0]))];
    throw new Error(`Invalid environment variables: ${fields.join(", ")}`);
  }

  return result.data;
}
