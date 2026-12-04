import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildCsp, securityHeaders } from "@/lib/security/headers";
import type { Database } from "@/lib/supabase/types";

const ASSET_PREFIXES = ["/_next/static", "/_next/image", "/brand", "/icons", "/serwist"];
const ASSET_FILES = ["/manifest.webmanifest", "/sw.js", "/favicon.ico", "/favicon.svg", "/robots.txt", "/sitemap.xml"];

// Second guard: even if the matcher is loosened, these paths never get a session cookie.
export function isAssetPath(pathname: string): boolean {
  return (
    ASSET_FILES.includes(pathname) ||
    ASSET_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  );
}

const APP_ROUTES = ["/home", "/onboarding", "/connections", "/circles", "/business", "/edit", "/view-as", "/vouches", "/write", "/gallery", "/notifications"];

export function isAppRoute(pathname: string): boolean {
  return APP_ROUTES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

// Search results depend on the signed in viewer, so a shared cache must never hold them.
export function isSearchPath(pathname: string): boolean {
  return pathname === "/search" || pathname.startsWith("/search/");
}

// A writing post page (/p/<id>) is public but varies by viewer, so it is never shared-cached.
export function isPostPath(pathname: string): boolean {
  return /^\/p\/[^/]+$/.test(pathname);
}
// One path segment in the handle format (the page lowercases it, so any case matches).
export function isProfilePath(pathname: string): boolean {
  return /^\/[a-z][a-z0-9_]{2,29}$/i.test(pathname);
}

// A story viewer (/<handle>/stories) needs a session and varies by viewer (case-insensitive like isProfilePath).
export function isStoryViewerPath(pathname: string): boolean {
  return /^\/[a-z][a-z0-9_]{2,29}\/stories(\/.*)?$/i.test(pathname);
}

// Next.js reads the nonce from the request's CSP header and stamps its own inline scripts.
function withSecurityHeaders(res: NextResponse, csp: string): NextResponse {
  res.headers.set("Content-Security-Policy", csp);
  Object.entries(securityHeaders()).forEach(([k, v]) => res.headers.set(k, v));
  return res;
}

export async function proxy(request: NextRequest) {
  if (isAssetPath(request.nextUrl.pathname)) return NextResponse.next();

  // Always overwritten here, so a client-sent value is never trusted. The (app) layout reads it.
  request.headers.set("x-pathname", request.nextUrl.pathname);
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, { dev: process.env.NODE_ENV !== "production" });
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", csp);
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          // Cache-Control, Expires and Pragma keep refreshed cookies out of shared caches.
          Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value));
        },
      },
    },
  );

  // getClaims verifies the token; never use getSession() on the server.
  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;
  if (!data?.claims && (isAppRoute(pathname) || isStoryViewerPath(pathname))) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    // Keep any cookies and cache headers Supabase set (for example clearing a dead session).
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    response.headers.forEach((value, key) => {
      if (["cache-control", "expires", "pragma"].includes(key)) redirect.headers.set(key, value);
    });
    redirect.headers.set("Cache-Control", "private, no-store");
    return withSecurityHeaders(redirect, csp);
  }
  // Layouts cannot set response headers, so signed in pages are marked here.
  // Profile pages vary by viewer, and a signed out response must not be shared either.
  if (isAppRoute(pathname) || isStoryViewerPath(pathname) || isSearchPath(pathname) || isProfilePath(pathname) || isPostPath(pathname)) {
    response.headers.set("Cache-Control", "private, no-store");
  }
  return withSecurityHeaders(response, csp);
}

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|brand|icons|serwist|manifest.webmanifest|sw.js|favicon.ico|favicon.svg|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
