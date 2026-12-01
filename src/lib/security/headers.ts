// The CSP carries a per request nonce, so proxy.ts builds it. The static headers
// below also go in next.config.ts headers() so asset responses (for example
// /serwist/sw.js.map) carry them too.

function supabaseOrigins(): { http: string; wss: string } | null {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return { http: url.origin, wss: `wss://${url.host}` };
  } catch {
    return null;
  }
}

export function buildCsp(nonce: string, { dev }: { dev: boolean }): string {
  const sb = supabaseOrigins();
  const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" ");
  return [
    "default-src 'self'",
    join("script-src 'self'", `'nonce-${nonce}'`, "'strict-dynamic'", dev ? "'unsafe-eval'" : undefined),
    join("style-src 'self'", `'nonce-${nonce}'`, dev ? "'unsafe-inline'" : undefined),
    join("img-src 'self' blob: data:", sb?.http),
    "font-src 'self'",
    join("connect-src 'self'", sb?.http, sb?.wss),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

export function securityHeaders(): Record<string, string> {
  return {
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  };
}
