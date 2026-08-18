import { validatePasswordPolicy } from "./password-policy";

const ctx = { email: "pradeesh@ascendingsoftware.in", name: "Pradeesh A P" };

describe("validatePasswordPolicy", () => {
  it("accepts a policy-compliant password", () => {
    expect(validatePasswordPolicy("Correct-Horse-42", ctx)).toEqual([]);
  });

  it("rejects a password shorter than 10 characters", () => {
    expect(validatePasswordPolicy("Short1!", ctx)).toContain("Password must be at least 10 characters long.");
  });

  it("rejects a purely numeric password", () => {
    expect(validatePasswordPolicy("1234567890", ctx)).toContain("Password cannot be entirely numeric.");
  });

  it("rejects a password with no letters at all", () => {
    expect(validatePasswordPolicy("123456789!", ctx)).toContain("Password must contain at least one letter.");
  });

  it("rejects a password equal to the user's email", () => {
    expect(validatePasswordPolicy(ctx.email, ctx)).toContain("Password cannot be the same as your email or name.");
  });

  it("rejects a password equal to the user's name (case-insensitive)", () => {
    expect(validatePasswordPolicy("PRADEESH A P", ctx)).toContain("Password cannot be the same as your email or name.");
  });

  it("can report multiple violations at once", () => {
    const errors = validatePasswordPolicy("123", ctx);
    expect(errors.length).toBeGreaterThan(1);
  });
});
