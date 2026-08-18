import { LoginThrottleService } from "./login-throttle.service";

describe("LoginThrottleService", () => {
  it("is not locked before any failures", () => {
    const svc = new LoginThrottleService();
    expect(svc.isLocked("a@b.com")).toBe(false);
  });

  it("locks the account after the max number of failures", () => {
    const svc = new LoginThrottleService();
    for (let i = 0; i < 4; i++) svc.recordFailure("a@b.com");
    expect(svc.isLocked("a@b.com")).toBe(false);
    svc.recordFailure("a@b.com"); // 5th failure trips the lock
    expect(svc.isLocked("a@b.com")).toBe(true);
  });

  it("is case- and whitespace-insensitive on the email key", () => {
    const svc = new LoginThrottleService();
    for (let i = 0; i < 5; i++) svc.recordFailure("  A@B.com ");
    expect(svc.isLocked("a@b.com")).toBe(true);
  });

  it("a success clears the failure count", () => {
    const svc = new LoginThrottleService();
    for (let i = 0; i < 4; i++) svc.recordFailure("a@b.com");
    svc.recordSuccess("a@b.com");
    svc.recordFailure("a@b.com");
    expect(svc.isLocked("a@b.com")).toBe(false);
  });

  it("does not lock a different account", () => {
    const svc = new LoginThrottleService();
    for (let i = 0; i < 5; i++) svc.recordFailure("a@b.com");
    expect(svc.isLocked("c@d.com")).toBe(false);
  });
});
