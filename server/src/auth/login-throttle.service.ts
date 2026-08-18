import { Injectable } from "@nestjs/common";

const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

interface FailureRecord {
  count: number;
  lockedUntil: number | null;
}

/**
 * Per-account login lockout after 5 failures within 15 minutes.
 * In-memory — fine for a single instance; move to Redis before
 * horizontally scaling the API to more than one process.
 */
@Injectable()
export class LoginThrottleService {
  private readonly failures = new Map<string, FailureRecord>();

  private key(email: string): string {
    return email.trim().toLowerCase();
  }

  isLocked(email: string): boolean {
    const record = this.failures.get(this.key(email));
    if (!record?.lockedUntil) return false;
    if (Date.now() >= record.lockedUntil) {
      this.failures.delete(this.key(email));
      return false;
    }
    return true;
  }

  recordFailure(email: string): void {
    const key = this.key(email);
    const record = this.failures.get(key) ?? { count: 0, lockedUntil: null };
    record.count += 1;
    if (record.count >= MAX_FAILURES) {
      record.lockedUntil = Date.now() + LOCKOUT_MS;
    }
    this.failures.set(key, record);
  }

  recordSuccess(email: string): void {
    this.failures.delete(this.key(email));
  }
}
