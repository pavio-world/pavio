# 006: Session handling

Date: 1 December 2026

## Context

Pavio signs people in with Supabase Auth. The session lives in cookies, and the access token expires, so something must refresh it on the server before pages read it. Next.js 16 calls this layer `proxy.ts`. A person can also act as a business page they manage, and the app must remember which profile is active without trusting the browser.

## Decision

- Use `@supabase/ssr`. `src/proxy.ts` creates a server client on each request, calls `getClaims()` to verify the token and refresh it, and writes any new cookies to the response. Server code never uses `getSession()`, because it does not verify the token.
- A signed out visitor to an app route (`/home`, `/onboarding`) is redirected to `/sign-in?next=...`. The redirect keeps the cookies and cache headers Supabase set.
- An asset guard (`isAssetPath`) backs up the matcher. Static assets, brand files, icons, the manifest, the service worker and `/serwist` never get a session cookie, so they stay cacheable.
- The active profile is the `pavio_acting` cookie (httpOnly, `sameSite=lax`). It is only a hint. Every read checks it against `my_profiles()`, and a value that is not in that list falls back to the person's own profile. No database column stores the active profile.

## Consequences

- Every page request makes one `getClaims()` call in the proxy.
- A tampered or stale `pavio_acting` cookie cannot give access to another profile, because the database function decides.
- Switching profiles in one browser does not affect another device.
- Writes still check `acts_as` in the database, as in privacy.md.
