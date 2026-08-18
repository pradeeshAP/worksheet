import { randomBytes, createHash } from "crypto";

/** A cryptographically random, hex-encoded token — the raw value handed to the client and never persisted. */
export function generateSecureToken(byteLength: number): string {
  return randomBytes(byteLength).toString("hex");
}

/** SHA-256 hex digest — this, not the raw token, is what gets stored so a DB leak alone can't be used to authenticate. */
export function hashToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}
