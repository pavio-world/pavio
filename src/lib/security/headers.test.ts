import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCsp, securityHeaders } from "./headers";

const directive = (csp: string, name: string) =>
  csp.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

afterEach(() => vi.unstubAllEnvs());

describe("buildCsp", () => {
  it("has no unsafe-inline or unsafe-eval in script-src in production, and has the nonce", () => {
    const csp = buildCsp("abc123", { dev: false });
    const script = directive(csp, "script-src");
    expect(script).toContain("'nonce-abc123'");
    expect(script).toContain("'strict-dynamic'");
    expect(script).not.toContain("'unsafe-inline'");
    expect(script).not.toContain("'unsafe-eval'");
    expect(directive(csp, "style-src")).not.toContain("'unsafe-inline'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("adds unsafe-eval and style unsafe-inline in development only", () => {
    const csp = buildCsp("n", { dev: true });
    expect(directive(csp, "script-src")).toContain("'unsafe-eval'");
    expect(directive(csp, "script-src")).not.toContain("'unsafe-inline'");
    expect(directive(csp, "style-src")).toContain("'unsafe-inline'");
  });

  it("names the Supabase URL and its wss form in img-src and connect-src", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    const csp = buildCsp("n", { dev: false });
    expect(directive(csp, "img-src")).toContain("https://abc.supabase.co");
    expect(directive(csp, "connect-src")).toContain("https://abc.supabase.co");
    expect(directive(csp, "connect-src")).toContain("wss://abc.supabase.co");
  });
});

describe("securityHeaders", () => {
  it("includes each static header", () => {
    const h = securityHeaders();
    expect(h["Strict-Transport-Security"]).toContain("max-age=");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Permissions-Policy"]).toContain("camera=()");
  });
});
