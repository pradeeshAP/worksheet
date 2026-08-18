import { generateSecureToken, hashToken } from "./secure-token";

describe("generateSecureToken", () => {
  it("returns a hex string of the requested byte length", () => {
    const token = generateSecureToken(32);
    expect(token).toMatch(/^[0-9a-f]+$/);
    expect(token).toHaveLength(64);
  });

  it("never generates the same token twice", () => {
    const a = generateSecureToken(48);
    const b = generateSecureToken(48);
    expect(a).not.toBe(b);
  });
});

describe("hashToken", () => {
  it("is deterministic for the same input", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
  });

  it("produces a 64-character hex SHA-256 digest", () => {
    const hash = hashToken("some-raw-token");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("different inputs hash to different values", () => {
    expect(hashToken("a")).not.toBe(hashToken("b"));
  });

  it("never equals the raw input it hashed — the raw value is never what gets stored", () => {
    const raw = generateSecureToken(32);
    expect(hashToken(raw)).not.toBe(raw);
  });
});
