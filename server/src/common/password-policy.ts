/**
 * Enforced identically on activation and on the authenticated
 * change-password endpoint — never trust a client-side check alone. The
 * frontend mirror at src/lib/password-policy.ts is kept in sync by hand.
 */
export function validatePasswordPolicy(password: string, context: { email: string; name: string }): string[] {
  const errors: string[] = [];

  if (password.length < 10) {
    errors.push("Password must be at least 10 characters long.");
  }
  if (/^\d+$/.test(password)) {
    errors.push("Password cannot be entirely numeric.");
  }
  if (!/[a-zA-Z]/.test(password)) {
    errors.push("Password must contain at least one letter.");
  }
  const lower = password.toLowerCase();
  if (lower === context.email.toLowerCase() || lower === context.name.toLowerCase()) {
    errors.push("Password cannot be the same as your email or name.");
  }

  return errors;
}
