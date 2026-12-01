# Security review: spec 01 app foundation

Reviewer: security-reviewer checklist (`.kiro/agents/security-reviewer.md`), performed directly because no invokable agent was available to this task. Read only: no source file was changed. Specification used: `docs/SECURITY.md`, `privacy.md`, `tech.md`. Branch `spec/01-app-foundation`.

Scope: `src/proxy.ts`, `src/lib/security/headers.ts`, `next.config.ts`, `src/app/auth/*`, `src/features/*/actions.ts`, `src/features/auth/schema.ts`, the three Supabase clients, `src/app/sw.ts`, `src/app/serwist/[path]/route.ts`, `src/lib/pwa/network-only.ts`, layouts, pages, `package.json` and the lockfile.

## Summary

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 1 |
| Medium | 3 |
| Low | 7 |

**High**

- **H-1** `isSafeReturnPath` accepts a tab, newline or carriage return after the first slash, so `/auth/callback` and the onboarding actions redirect to an attacker's site after a real sign in. Confirmed with the WHATWG URL parser. This is the privacy review's M-1, raised here to High because the payload is reachable from a plain link and ends in a redirect off the site right after a real login.

No Critical findings. The Supabase advisor shows exactly the baseline (6 `anon`, 27 `authenticated`, leaked password protection).

## Findings

### H-1 Open redirect through tab, newline and carriage return in the return path

Evidence:

- `src/features/auth/schema.ts:5-12`: `isSafeReturnPath` rejects only `//` and `/\` at the start.
- `src/app/auth/callback/route.ts:36-40`: `new URL(safeNext ?? "/home", origin)` then `NextResponse.redirect`.
- `src/features/onboarding/actions.ts:15,49,66`: `redirect(dest(formData.get("next")))`.
- `src/app/(public)/sign-in/page.tsx:9` and `src/app/(app)/onboarding/page.tsx:9`: `next` from the query string is passed through the same check and placed in a hidden input.

Check run: `new URL("/\t/evil.com", "https://pavio.world").href` gives `https://evil.com/`. The same holds for `\n` and `\r`, because the URL parser strips those characters before parsing, which turns `/` + tab + `/evil.com` into `//evil.com`.

Attack: the attacker sends a victim `https://pavio.world/sign-in?next=/%09/evil.com`. The victim signs in with a genuine magic link, the callback redirects to `https://evil.com/`, and the page can imitate a "session expired, sign in again" screen. `/\t/` also reaches `redirect()` in the onboarding actions for a new user. Supabase checks the redirect allowlist for `emailRedirectTo`, but the `next` value rides inside the query string of an allowed URL, so the allowlist does not stop it.

Smallest fix: in `isSafeReturnPath`, reject any control character and backslash anywhere (`/[\u0000-\u001f\u007f\\]/`), and require that `new URL(p, "http://x").origin === "http://x"`. Add the tab, newline, carriage return, `/%09/` decoded and `/\\` cases to `src/features/auth/schema.test.ts`, with a property test that no accepted path resolves to another origin. Fix in task 21.4.

### M-1 Magic link emails can be exhausted by anyone, which blocks sign in for everyone

Evidence: `src/features/auth/actions.ts:18-27` has no limit of its own. `docs/SECURITY.md` records 100 emails per hour for the whole project. A script that posts the sign in form with random addresses uses the hour's quota, and real users then receive no link.

Risk: denial of service on sign in, plus unwanted email sent to third parties from `hi@pavio.world`. Supabase adds a per address cooldown, which does not help against many addresses.

Smallest fix: a per IP limit before `signInWithOtp` (a counter in the database or the platform firewall rule on Vercel for `/sign-in` POST), and Supabase CAPTCHA (Turnstile) in the Auth settings. Dominic decides whether this is needed before launch. Record it either way.

### M-2 Consent rows can be written directly from the browser

Evidence: this is privacy review M-2. The publishable key lets a signed in browser insert its own `terms_acceptances` rows, so version and timestamp are client controlled, while `recordAcceptances` in `src/features/onboarding/actions.ts:17-24` is only the honest path. Not an attack on other users. Listed because the server action gives a false sense that the server decides the version. Fix as in the privacy review.

### M-3 Hand kept route lists fail open

Evidence: `src/proxy.ts:19` (`APP_ROUTES`), `src/lib/pwa/network-only.ts:4` (`NETWORK_ONLY_PREFIXES`), and `src/app/(app)/layout.tsx` all list signed in routes by hand. A new `(app)` route that is missing from the first list is served without the redirect to sign in at the proxy and without `Cache-Control: private, no-store`. A route missing from the second can be answered by the service worker's navigation rule, which is NetworkOnly, so nothing is stored today, but the next person who adds a caching rule inherits the gap. The existing comment already marks it as a shortcut, and the privacy review lists the same item. Fix: derive the list from one exported constant used by the proxy, the worker and a test that lists the `(app)` folder, or invert the proxy to "everything is private except a public allowlist".

### L-1 Prefetch requests skip the proxy

`src/proxy.ts:75-84`: the matcher excludes requests with `next-router-prefetch` or `purpose: prefetch`. Those responses carry no CSP and no `Cache-Control: private, no-store` header, and the session is not refreshed. The payload is a Flight response, not HTML, and the layout still redirects a signed out user, so no data leaks today. Re-check whenever an `(app)` page returns user data in the prefetchable part of the tree.

### L-2 Session cookies are readable by scripts

`@supabase/ssr` sets the `sb-` cookies without `HttpOnly` because the browser client reads them. `src/lib/supabase/client.ts` exists but no component imports it yet. If no feature needs the browser client for auth, document that the cookie is script readable, and keep the strict nonce CSP as the compensating control. `pavio_acting`, `pavio_lang` are HttpOnly, `Secure` in production and `SameSite=Lax`. `pavio_theme` is not HttpOnly by design and holds nothing sensitive.

### L-3 `NEXT_PUBLIC_SITE_URL` unset throws

`src/features/auth/actions.ts:12`: `new URL("/auth/callback", undefined)` throws a TypeError, so sign in returns a 500 with the generic error page. No leak, but a missing Vercel variable is easy to hit (the Preview build already failed once). Fall back to `site.domain` as `sitemap.ts` does, or check the variable at startup.

### L-4 Sign out is a POST route without an origin check

`src/app/auth/sign-out/route.ts`. Next.js checks the origin for server actions but not for route handlers. The `sb-` cookies are `SameSite=Lax`, so a cross site POST does not carry the session and the practical risk is nil. Listed so a later change to `SameSite=None` does not reopen it.

### L-5 HSTS `includeSubDomains; preload`

`src/lib/security/headers.ts:46`. Correct for `pavio.world` once every subdomain serves HTTPS. Submitting to the preload list is hard to undo. Decide before submitting. Not a code defect.

### L-6 Dependency declarations

- `@supabase/supabase-js` is a `devDependency` (`package.json`) but `src/lib/supabase/admin.ts` imports it at runtime. It works because `@supabase/ssr` depends on it and Vercel installs dev dependencies for the build. Move it to `dependencies` pinned.
- Dev dependencies use `^` ranges (`@supabase/supabase-js`, `@types/node`, `dotenv`, `fast-check`, `pg`, `tsx`, `vitest`, `@types/pg`). Runtime dependencies are exact. The lockfile is committed, so builds are reproducible.
- `npm audit`: 0 vulnerabilities.

### L-7 No `global-error.tsx`

`src/app/error.tsx` is generic and shows no error detail, which passes. An error thrown in the root layout falls back to the Next.js default page. In production this shows no stack, so this is cosmetic.

## Checks

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | Secrets | Pass | Secret key appears in `src/lib/supabase/admin.ts` (with `import "server-only"`), `supabase/seed/`, the hook script `scripts/hooks/guard-secret-key.mjs`, a property test that only names the `service_role` claim, and docs. Nothing in `src/` imports `createAdminClient` yet. Only the Supabase URL, publishable key and site URL carry `NEXT_PUBLIC_`. No JWT or `sb_secret_` value in tracked files. `.env*` is ignored except `.env.example`, which holds empty values. |
| 2 | Advisor baseline | Pass | `supabase db advisors --linked`: 6 `anon`, 27 `authenticated`, 1 leaked password protection. Nothing else. |
| 3 | XSS | Pass | One `dangerouslySetInnerHTML` (`src/app/layout.tsx:37`) with a constant script string and the nonce. `react/no-danger` is an error elsewhere. No user text is rendered as HTML. |
| 4 | Input validation | Pass with H-1 | `sendMagicLink` (email schema), `signInWithGoogle` (flag, return path), `switchActingProfile` (uuid, checked against `my_profiles()`), `createProfile` (Zod object, handle regex, enums, terms literal), `acceptTermsOnly` (checkbox, versions from config), `setLanguage` (enum). No string built SQL. Return path validation is incomplete, see H-1. |
| 5 | Server side authority | Pass | Server clients are built from the session cookie. The proxy uses `getClaims()`. Profile writes rely on RLS. The acting cookie is a hint, checked on every read. Reads of the acting profile go through `my_profiles()`. |
| 6 | AI route | Not applicable yet | `src/lib/ai/` does not exist in this spec. |
| 7 | Headers and CORS | Pass | CSP built per request with a nonce (`randomUUID`, 122 bits), `strict-dynamic`, no `unsafe-inline` or `unsafe-eval` in production, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests`. HSTS, Referrer Policy, nosniff and Permissions Policy on every response, also in `next.config.ts`. No CORS headers are set. See L-1 and L-5. |
| 8 | Cookies and sessions | Pass with L-2, L-4 | See the cookie table in `docs/SECURITY.md`. Refreshed session responses carry the no-cache headers (`src/proxy.ts:56-58`, also copied onto the sign in redirect). Server actions are protected by the built in Next.js origin check. |
| 9 | Uploads | Not applicable yet | No upload code in this spec. |
| 10 | Errors and debug | Pass | `error.tsx` shows no detail. `mapDbError` returns string keys, never database text. Auth failures return the same message for success, error and rate limit. |
| 11 | Dependencies | Pass with L-6 | `npm audit` clean, lockfile committed, runtime versions exact, TypeScript pinned (decision 007). |
| 12 | User supplied URLs | Pass | The server fetches no user supplied URL. The only user URL input is the return path, which is a redirect target, see H-1. |
| 13 | Exposed files | Pass | `productionBrowserSourceMaps: false`. `.env` and `.git` are not under `public/`. The service worker source map exists only when the Serwist build emits it, and it carries the static headers. Live check below. |
| 14 | Logging | Pass | The only `console.error` calls log the error name, status and code (`src/app/auth/callback/route.ts:28`, `src/features/auth/actions.ts:23,33`). No email, code, token or key is logged. |

## Service worker

Pass. `src/app/sw.ts` precaches the build output and `/offline`. Both runtime rules are `NetworkOnly`, so no page or API response reaches Cache Storage. `isNetworkOnly` covers `/api`, `/auth`, `/sign-in`, `/onboarding`, `/home`, the Supabase host, signed URLs and `token` query strings. The worker route sends `Service-Worker-Allowed: /` (library default) and is excluded from the proxy. See M-3 for the hand kept prefix list.

## Not verified, for Dominic

1. On the deployed domain: `/.env` and `/.git/config` return 404, `/serwist/sw.js.map` carries the headers, and the response headers match `docs/SECURITY.md`.
2. Supabase dashboard: magic link expiry (3600 s), Auth rate limits, and that the redirect URL allowlist lists exact URLs and no wildcards on the production domain.
3. Whether a CAPTCHA or per IP limit is wanted before launch (M-1).
4. The Preview build failure on Vercel was not examined.
5. `npm run test:property` was not run, as instructed. `npm audit` and the advisors were run.

## Next

Task 21.4 fixes H-1 with a test, then re-runs this review for that finding and appends the result here. M-1 to M-3 need Dominic's decision on scope.

## Re-review (task 21.4)

Scope: H-1 only. A dedicated security-reviewer agent was not available in this session, so the author of the fix checked it directly. This is a self check, not an independent review.

- **H-1 fixed** in commit 5467603. `isSafeReturnPath` now rejects `//`, any backslash and any control character (tab, CR, LF and the rest of U+0000 to U+001F, and U+007F) anywhere in the path. It then parses the path against a dummy origin and rejects it if the origin changed.
- Unit tests cover `"/\t/evil.com"`, `"/\n/evil.com"`, `"/\r/evil.com"`, `"/\t\\evil.com"`, `"/a\\b"` and the existing cases. `"/%09"` is accepted on purpose, because it stays a path on this origin.
- All callers go through this one function, so there is no second copy to fix.
- No new Critical or High found. The other findings (Mediums) are unchanged.
