// Paths the service worker must never answer from a cache (Req 11.6 to 11.8).
// shortcut: (app) routes are listed by hand, add each new (app) route here when it ships.
const NETWORK_ONLY_PREFIXES = ["/api", "/auth", "/sign-in", "/onboarding", "/home", "/connections", "/circles", "/business", "/edit", "/view-as", "/search", "/vouches", "/write", "/gallery", "/notifications", "/p"];

export function isNetworkOnly(url: URL, supabaseHost?: string): boolean {
  const { pathname, host, searchParams } = url;
  if (supabaseHost && host === supabaseHost) return true;
  if (searchParams.has("token") || pathname.includes("/object/sign/")) return true;
  // Self contained on purpose (decision 008): story viewer /<handle>/stories.
  if (/^\/[a-z][a-z0-9_]{2,29}\/stories(\/.*)?$/i.test(pathname)) return true;
  return NETWORK_ONLY_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
