import type { RequestHandler } from "express";
import helmet from "helmet";
import { deniedOrigin } from "./http-error.ts";

export function browserHeaders(production: boolean) {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        baseUri: ["'none'"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        frameAncestors: ["'none'"],
        frameSrc: ["'self'", "https://www.youtube-nocookie.com"],
        imgSrc: [
          "'self'",
          "data:",
          "https://upload.wikimedia.org",
          "https://thumb.wikimedia.org",
          "https://wger.de",
        ],
        styleSrc: ["'self'", "'unsafe-inline'"],
        upgradeInsecureRequests: production ? [] : null,
      },
    },
    strictTransportSecurity: production ? { maxAge: 31_536_000, includeSubDomains: false } : false,
    xFrameOptions: { action: "deny" },
  });
}

const safeMethods = new Set(["GET", "HEAD"]);

export function checkApiOrigin(origin: string | undefined): RequestHandler {
  return (request, _response, next) => {
    if (origin && !safeMethods.has(request.method)) {
      const supplied = request.get("Origin");
      const site = request.get("Sec-Fetch-Site");
      if ((supplied !== undefined && supplied !== origin) || site === "cross-site")
        throw deniedOrigin();
    }
    next();
  };
}
