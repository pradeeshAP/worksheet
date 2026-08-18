import { doubleCsrf } from "csrf-csrf";
import type { NextFunction, Request, Response } from "express";
import { configuration } from "../config/configuration";
import { ACCESS_TOKEN_COOKIE } from "../auth/cookies.util";

const env = configuration();

// The session identifier the double-submit token is bound to. Deliberately
// the access token cookie, not the refresh token — the refresh token isn't
// sent on most routes (bug found live: an earlier version read
// refresh_token here, breaking CSRF validation on almost every protected
// endpoint). This does mean the identifier changes whenever the access
// token silently rotates via /auth/refresh — see the overwrite=true note on
// generateCsrfToken below for why that matters.
function getSessionIdentifier(req: Request): string {
  return req.cookies?.[ACCESS_TOKEN_COOKIE] ?? "anonymous";
}

const {
  generateToken,
  doubleCsrfProtection: rawDoubleCsrfProtection,
} = doubleCsrf({
  getSecret: () => env.CSRF_SECRET,
  getSessionIdentifier,
  cookieName: env.NODE_ENV === "production" ? "__Host-csrf" : "csrf-token",
  cookieOptions: {
    httpOnly: true,
    sameSite: "strict",
    secure: env.NODE_ENV === "production",
    path: "/",
  },
  size: 64,
  ignoredMethods: ["GET", "HEAD", "OPTIONS"],
});

// Applied globally in main.ts, before Nest's own routing (and therefore
// before any @Public() decorator is visible) — so the handful of routes
// that must be reachable without an existing CSRF cookie (first login,
// token refresh, and the whole public activation flow) are exempted here
// by path instead.
const CSRF_EXEMPT_PATHS = new Set(["/auth/login", "/auth/refresh", "/auth/forgot-password", "/auth/reset-password"]);

export function doubleCsrfProtection(req: Request, res: Response, next: NextFunction) {
  if (CSRF_EXEMPT_PATHS.has(req.path) || req.path.startsWith("/activation/")) {
    return next();
  }
  return rawDoubleCsrfProtection(req, res, next);
}

/**
 * Mints a double-submit CSRF token. `overwrite` should be `true` for any
 * endpoint whose entire job is "give me a usable token right now" (see
 * GET /auth/csrf-token) — the library's own default (`overwrite: false`)
 * tries to reuse and re-validate any existing cookie instead of minting a
 * fresh one, and throws if that cookie's session identifier no longer
 * matches (e.g. after an access-token refresh), permanently breaking every
 * CSRF-protected action until the stale cookie is cleared by hand. Found
 * live, not by inspection.
 */
export function generateCsrfToken(req: Request, res: Response, overwrite = false): string {
  return generateToken(req, res, overwrite);
}
