import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/types";

const ASSET_PREFIXES = ["/_next/static", "/_next/image", "/brand", "/icons", "/serwist"];
const ASSET_FILES = ["/manifest.webmanifest", "/sw.js", "/favicon.ico", "/robots.txt", "/sitemap.xml"];

// Second guard: even if the matcher is loosened, these paths never get a session cookie.
export function isAssetPath(pathname: string): boolean {
  return (
    ASSET_FILES.includes(pathname) ||
    ASSET_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  );
}

const APP_ROUTES = ["/home", "/onboarding"];

export function isAppRoute(pathname: string): boolean {
  return APP_ROUTES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function proxy(request: NextRequest) {
  if (isAssetPath(request.nextUrl.pathname)) return NextResponse.next();

  // Always overwritten here, so a client-sent value is never trusted. The (app) layout reads it.
  request.headers.set("x-pathname", request.nextUrl.pathname);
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
  if (!data?.claims && isAppRoute(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    const redirect = NextResponse.redirect(url);
    // Keep any cookies and cache headers Supabase set (for example clearing a dead session).
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    response.headers.forEach((value, key) => {
      if (["cache-control", "expires", "pragma"].includes(key)) redirect.headers.set(key, value);
    });
    return redirect;
  }
  // Layouts cannot set response headers, so signed in pages are marked here.
  if (isAppRoute(pathname)) response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: [
    {
      source:
        "/((?!_next/static|_next/image|brand|icons|serwist|manifest.webmanifest|sw.js|favicon.ico|robots.txt|sitemap.xml).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
