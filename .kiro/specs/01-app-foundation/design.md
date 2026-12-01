# Design Document: 01 App Foundation

## Resolved decisions used in this design

This design follows the approved requirements and their "Resolved decisions" (OQ-1 to OQ-18). It builds the empty but real app around the Spec 00 database and adds no feature screens. Every database fact below is read from the applied migrations, chiefly `20261125195133_create_lookup_tables.sql` and `20261125211353_create_profiles_and_acts_as.sql`, never guessed.

Points settled while reading the sources, including Dominic's decisions on the Spec 00 schema test and the reserved handles, are listed in the last section, "Resolved points and notes".

## Overview

Spec 01 delivers a deployable shell: Next.js App Router scaffolded into the existing repository, the Pavio design tokens, English and Swahili, the three Supabase clients and the session refresh, magic-link and Google sign in, first-sign-in onboarding that writes the person profile, the acting-as selector, the public landing and draft legal pages, the PWA frame and the security baseline. It adds exactly one table (`terms_acceptances`) and one data-only migration (new reserved handles).

The app never re-implements a visibility or ownership rule in TypeScript. It calls the Spec 00 functions (`my_profiles`, `acts_as`) and writes to tables that have policies (`profiles`, `terms_acceptances`) as the signed-in user, so RLS and the Spec 00 triggers do the enforcing.

### Main design decisions

- **Per-request CSP nonce in `proxy.ts`** (OQ-8, decision 005). No `'unsafe-inline'` for scripts. The landing and legal pages render dynamically so they carry a nonce. This is the single biggest trade-off and is recorded as a decision.
- **One session-refresh file, `proxy.ts`**, using `@supabase/ssr` and `getClaims()` to revalidate, never `getSession()` in server code.
- **Acting-as is server-only and validated against `my_profiles()` on every read and every switch.** A forged cookie can never select a profile the user does not manage.
- **Onboarding is two ordered table inserts** (acceptances first, idempotent; then the profile), no new database function, so the advisor baseline stays unchanged (OQ-5).
- **Theme and signed-out language live in cookies only.** The server renders the cookie theme, or light as a fixed default, and a nonce-carrying inline script applies the OS preference before first paint (OQ-13, OQ-15).

## Architecture

### Request flow

```mermaid
sequenceDiagram
    participant B as Browser (PWA)
    participant SW as Service Worker (Serwist)
    participant P as proxy.ts (session refresh)
    participant RSC as Server Component / Action / Route
    participant SB as Supabase (Auth + Postgres)

    B->>SW: navigate / fetch
    Note over SW: (app), /auth, /api, Supabase URL,<br/>signed storage URL -> network only, never cached
    SW->>P: forward request (navigations + dynamic)
    Note over P: matcher skips _next/static, _next/image,<br/>brand assets, manifest, sw.js (or /serwist), favicon
    P->>P: generate nonce (>=128 bits), build CSP with 'strict-dynamic'
    P->>SB: supabase.auth.getClaims() (verifies JWT, refreshes if near expiry)
    SB-->>P: refreshed session cookies
    P->>P: set x-nonce request header; write CSP + security headers;<br/>write refreshed auth cookies + cache headers to response
    P->>RSC: request with x-nonce, refreshed cookies
    RSC->>RSC: read nonce from headers(); server.ts client from session cookies
    RSC->>SB: queries as authenticated user (RLS applies) / my_profiles(), acts_as()
    SB-->>RSC: rows the user may see
    RSC-->>B: HTML with nonce on every inline script; (app) responses Cache-Control: private, no-store
```

The three clients live in `src/lib/supabase/`:

- **`client.ts` (Browser_Client).** `createBrowserClient<Database>(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)`. Used only in client components (for example the magic-link submit and the realtime stretch later). Singleton inside `@supabase/ssr`.
- **`server.ts` (Server_Client).** `createServerClient<Database>(url, publishableKey, { cookies })` built per request from `cookies()` (Next.js `next/headers`). Every query runs as the user's `authenticated` role or as `anon`, so RLS applies. Server components get a read-only cookies adapter whose `setAll` is wrapped in try/catch (they cannot write cookies); the real cookie writing happens in `proxy.ts`.
- **`admin.ts` (Admin_Client).** First line `import "server-only";`. Reads `SUPABASE_SECRET_KEY`, creates a plain `createClient<Database>` with `auth: { persistSession: false, autoRefreshToken: false }`. Bypasses RLS. **Not imported by any module in this spec** (Req 4.6); it exists so later specs (AI usage) have the one allowed place. The `server-only` import makes any client-component import a build error.

### Session refresh (`proxy.ts`)

Next.js 16 names this file `proxy.ts` and the export `proxy` (Req 4.8; confirmed in the Next.js and Supabase docs read for this design). Responsibilities, in order:

1. Generate a nonce: `Buffer.from(crypto.randomUUID()).toString("base64")` (128-bit UUID, Req 12.11). Build the CSP string with `'nonce-<nonce>'` and `'strict-dynamic'` in `script-src`, no `'unsafe-inline'` (Req 12.12). In development only, add `'unsafe-eval'` to `script-src` and `'unsafe-inline'` to `style-src` (React dev needs them); production uses `'nonce-<nonce>'` for styles.
2. Create the Server_Client bound to this request's cookies.
3. `await supabase.auth.getClaims()` to revalidate and, when near expiry, refresh the session. Never `getSession()` here.
4. Set the `x-nonce` request header so server components can read the nonce via `headers()`.
5. Write the CSP and the other Security_Headers (below) on the response.
6. Return the response that `@supabase/ssr` last built, so the refreshed `Set-Cookie` and its `Cache-Control`/`Expires`/`Pragma` cache headers reach the browser. When a redirect response is returned instead (for example an unauthenticated request to `/home` or another `(app)` route, Req 5.13), copy the Supabase cookies and cache headers onto it first.

**Matcher** (Req 4.9, 4.13). The matcher excludes paths that must never carry a session or a nonce:

```
matcher: [{
  source: "/((?!_next/static|_next/image|brand|icons|manifest.webmanifest|sw.js|favicon.ico|robots.txt|sitemap.xml).*)",
  missing: [
    { type: "header", key: "next-router-prefetch" },
    { type: "header", key: "purpose", value: "prefetch" },
  ],
}]
```

If the Serwist check (see "Service worker") picks `@serwist/turbopack`, the service worker is served from the `/serwist/...` route instead of `/sw.js`, so `serwist` is added to the matcher's exclusion list next to `sw.js` and to `isAssetPath` below. With the `@serwist/next` webpack fallback the list stays as shown.

**Second guard (OQ-14, Req 4.13).** Even inside `proxy`, before the Supabase client is created, an early `return NextResponse.next()` runs for any request whose path matches the static/brand/manifest/sw (or `serwist`)/favicon set. This guarantees that if the matcher is ever loosened, the refresh logic still writes no auth cookie on those paths. The guard is one small predicate `isAssetPath(pathname)` shared with the test.

### Trust and routing

- **Two homes, two URLs.** The public Landing_Page is `/` (`(public)/page.tsx`). The signed-in App_Shell home is `/home` (`(app)/home/page.tsx`). The `(app)` group has no `page.tsx` of its own, so the two route groups never both resolve to `/`.
- **Auth gate.** `proxy.ts` reads the verified claims. For a request to the `(app)` group (`/home`, `/onboarding`) with no valid session, it redirects to `/sign-in?next=<path>` (Req 5.13). For a signed-in user who is not an Onboarded_User requesting any `(app)` route other than `/onboarding`, it redirects to `/onboarding` (Req 5.14). The `(public)` group, `/sign-in`, `/terms`, `/privacy`, `/offline` are served to everyone (Req 5.15). These checks use only `getClaims()`; whether the user is onboarded is a cheap server read done in the layout, not in the proxy, to keep the proxy fast (see Onboarded_User below).
- **Signed-in users on `/`.** The Landing_Page server component calls `getOnboardingState()` when a session exists: an Onboarded_User is redirected to `/home`, a signed-in user who is not onboarded to `/onboarding`, and a signed-out visitor sees the landing page. Finishing onboarding and signing in also end at `/home` (or a validated `next` path).
- **Acting-as** selects which managed profile performs an action; it never widens what the user may see.

## Components and Interfaces

### Folder layout (every file this spec creates)

```
src/
  app/
    layout.tsx                      root layout: <html lang>, theme class, fonts, nonce theme script
    globals.css                     Tailwind v4 @theme tokens + base
    not-found.tsx                   Not_Found_Page (404) — also the shared "private or missing"
    error.tsx                       friendly error page, no detail (Req 10.12)
    manifest.ts                     web app manifest (Req 11.1)
    robots.ts                       robots
    sitemap.ts                      sitemap
    sw.ts                           Serwist service worker source
    serwist/[path]/route.ts         only if @serwist/turbopack is chosen (serves the SW)
    (public)/
      layout.tsx                    public chrome + language switcher
      page.tsx                      Landing_Page at / (redirects signed-in users, see Trust and routing)
      sign-in/page.tsx              sign in (email + Google when flag on)
      terms/page.tsx                Legal_Pages (draft notice, operator placeholder)
      privacy/page.tsx
      offline/page.tsx             Offline_Page
    (app)/
      layout.tsx                    App_Shell: auth gate, header, switcher, controls
      home/page.tsx                 App_Shell home at /home (shows Acting_Profile only)
      onboarding/page.tsx           Onboarding_Flow (full form or terms-only step)
    auth/
      callback/route.ts             code -> session, then route by Onboarded_User
      sign-out/route.ts             end session, delete Acting_Cookie, redirect to /
  components/
    ui/                             only the shadcn components a screen here uses
    logo.tsx                        renders the right brand file for the theme
    language-switcher.tsx
    theme-toggle.tsx
    profile-switcher.tsx            Profile_Switcher (client, calls the switch action)
  features/
    auth/
      schema.ts                     Zod: email, return path
      actions.ts                    sendMagicLink, signInWithGoogle start
    onboarding/
      schema.ts                     Zod: handle, display name, language, dot colour, terms
      actions.ts                    createProfile, acceptTermsOnly
      queries.ts                    getOnboardingState (server)
    acting-as/
      helper.ts                     Acting_As_Helper (getActingContext) + pickActingProfile
      actions.ts                    switchActingProfile (validates then sets cookie)
    theme/
      theme.ts                      parseThemeMode, THEME_COOKIE, theme <script> string
    i18n/ (see src/lib/i18n)
  lib/
    supabase/
      client.ts  server.ts  admin.ts  errors.ts   (types.ts already exists)
    i18n/
      index.ts                      t(), getInterfaceLanguage, LANGUAGE_COOKIE, parseLanguage
    security/
      headers.ts                    buildCsp(nonce), securityHeaders()
  config/
    site.ts  flags.ts
    strings/en.ts  strings/sw.ts
  proxy.ts
tests/
  e2e/
    landing.spec.ts  auth-gate.spec.ts  sign-in.spec.ts  sw-cache.spec.ts
  property/
    handle.property.test.ts         (new) Req 14.5
    acting-as.property.test.ts      (new) Req 14.4
supabase/
  migrations/<ts>_create_terms_acceptances.sql
  migrations/<ts>_reserve_app_route_handles.sql   written after the Serwist check settles the routes
  tests/17_terms_acceptances.test.sql
  tests/01_schema.test.sql          (edited: exact table set and exact reserved word set, see notes)
public/brand/                       copies of light/dark/white/black primary/secondary/wordmark/icon
public/icons/                       192 and 512 PWA icons + apple-touch-icon (from branding/)
next.config.ts                      Serwist wrapper + headers + productionBrowserSourceMaps:false
playwright.config.ts
.eslintrc / eslint.config.mjs
```

Unit tests live next to their code as `*.test.ts` (Req 1.7): `theme.test.ts`, `i18n/index.test.ts`, `acting-as/helper.test.ts`, `onboarding/schema.test.ts`, `auth/schema.test.ts`, and `src/lib/supabase/reserved-handles.test.ts` (route coverage, Req 8.1).

### i18n: the T_Helper

```ts
// src/config/strings/en.ts
export const en = {
  "landing.tagline": "Your place in the world.",
  "auth.checkEmail": "Check your email for a sign-in link.",
  "onboarding.handleTaken": "That handle is not available. Try another.",
  // ...flat quoted keys
} as const;

// src/config/strings/sw.ts
export const sw: Record<keyof typeof en, string> = {
  "landing.tagline": "Nafasi yako duniani.",
  // ...same keys
};

// src/lib/i18n/index.ts
import { en } from "@/config/strings/en";
import { sw } from "@/config/strings/sw";
export type StringKey = keyof typeof en;
export type Lang = "en" | "sw";
const catalogues = { en, sw } as const;
export function t(key: StringKey, lang: Lang): string {
  return catalogues[lang][key] ?? key; // Req 3.8 fallback
}
```

`sw` is typed `Record<keyof typeof en, string>`, so a missing or extra Swahili key is a compile error (Req 3.8, enforces 3.5 at build time alongside the save hook). `t` takes `StringKey`, so an unknown key fails the type check (Req 3.8). Components receive the current `Lang` from the layout (resolved server-side) and call `t(key, lang)`; there is no React context, keeping client JS small.

`getInterfaceLanguage()` (server): if signed in with a person profile, read `preferred_language` from `my_profiles()` (Req 3.12); else read the Language_Cookie; else `"en"` (Req 3.13). `parseLanguage(raw)` maps any unknown stored value to `"en"` (Req 14.6).

### Acting_As_Helper

```ts
// src/features/acting-as/helper.ts
export type Managed = { profileId: string; type: "person" | "business";
  handle: string; displayName: string; role: string; preferredLanguage: string };

// pure, unit- and property-tested
export function pickActingProfile(managed: Managed[], cookieValue: string | undefined): Managed {
  const person = managed.find((m) => m.role === "person");
  const chosen = cookieValue && managed.find((m) => m.profileId === cookieValue);
  return chosen ?? person ?? managed[0];
}

// server: reads my_profiles() through the Server_Client, reads the cookie, returns context
export async function getActingContext(): Promise<{ managed: Managed[]; acting: Managed } | null>;
```

`getActingContext` calls `public.my_profiles()` via `server.ts`, maps rows to `Managed`, reads the Acting_Cookie, and returns `pickActingProfile(...)` as `acting`. Because `managed` is exactly what `my_profiles()` returned for this session, the returned profile is always one the user controls (Req 9.1–9.5). The app reads the acting profile only through this helper, only on the server (Req 9.5).

**Switch action** (`switchActingProfile(profileId)`): validates `profileId` against `my_profiles()` on the server; if present, writes the Acting_Cookie; if not, leaves the cookie unchanged and returns a typed failure with `t("error.generic", lang)` (Req 9.8, 9.9). Acting_Cookie attributes: `httpOnly: true`, `secure: process.env.NODE_ENV === "production"`, `sameSite: "lax"`, `path: "/"` (Req 9.6). Sign-out deletes it (Req 5.12).

The Profile_Switcher lists each managed profile (display name, handle, type) and marks the acting one; with a single managed profile it shows the acting profile with no chooser (Req 9.7, 9.10).

### Onboarding

`getOnboardingState()` (server) returns one of: `needsProfile` (no person profile), `needsTerms` (has a person profile but is missing a current-version acceptance row for `terms` or `privacy`), or `onboarded`.

**Onboarded_User** = has a person profile in `my_profiles()` **and** a `terms_acceptances` row for the current version of both `terms` and `privacy`. "Current version" is read from `src/config/site.ts`:

```ts
// src/config/site.ts
export const legal = { termsVersion: "2026-12-01", privacyVersion: "2026-12-01" } as const;
```

Routing (Req 5.8, 5.9, 6.11, 6.17, 6.23): the auth callback and the `(app)` layout call `getOnboardingState()`. `onboarded` → `/home` or the validated return path; `needsProfile` → full onboarding form; `needsTerms` → the terms-only step (Terms_Checkbox + legal links, no profile fields). An Onboarded_User who opens `/onboarding` is redirected to `/home` (Req 6.17). A successful `createProfile` or `acceptTermsOnly` redirects to `/home` (or the validated return path).

**Create order (OQ-5, Req 6.9, 6.10, 6.18–6.20, 6.22).** `createProfile` validates with the shared Zod schema (Req 6.6), rejects an unticked terms box server-side (Req 6.4), then runs two ordered inserts through the Server_Client (`authenticated` role), no RPC:

1. **Acceptances first.** Insert the `terms` and `privacy` rows for the current versions. Idempotent: insert with `.upsert(..., { onConflict: "user_id,document_name,document_version", ignoreDuplicates: true })`, or tolerate SQLSTATE `23505` on the unique constraint, so a retry with existing rows is treated as done (Req 6.19). If this step fails for any other reason, stop and show the generic error; insert no profile (Req 6.18).
2. **Then the profile.** Insert one `profiles` row with `type: 'person'` and the granted insert columns (`handle, display_name, preferred_language, dot_colour`; others defaulted). The policy `profiles_authenticated_insert` and the trigger `profiles_before_write` set `owner_user_id` from the session; the unique index `profiles_owner_user_uq` stops a second person profile.

If the profile insert fails after acceptances are recorded, the rows stay and the user can submit again (Req 6.20); the retry's acceptance step is a no-op by idempotency.

**Terms-only step** (`acceptTermsOnly`): inserts only the missing current-version acceptance rows, inserts no profile (Req 6.24).

The app learns a handle is reserved or taken only from the profile insert error (Req 6.21, OQ-6).

### Error_Map (`src/lib/supabase/errors.ts`)

Turns a Postgres/PostgREST error into a `StringKey`. Spec 00 raises `PT*` codes that PostgREST maps to HTTP `4xx`, and the `@supabase/supabase-js` error carries `code` (SQLSTATE) and `message` (our stable key).

| Observed error | `StringKey` returned | Requirement |
|---|---|---|
| code `PT422`, message `profile.handle_reserved` | `onboarding.handleTaken` | 6.12 |
| unique violation `23505` on index `profiles_handle_uq` | `onboarding.handleTaken` | 6.13 |
| unique violation `23505` on index `profiles_owner_user_uq` | (not shown) signal "already has profile" → redirect to `/home` | 6.14 |
| check violation `23514` (handle format `profiles_handle_format`) | `onboarding.handleInvalid` | 6.7, server guard after Zod |
| anything else | `error.generic` | 6.15 |

The map matches `23505` by the constraint/index name in the message (Postgres includes it), so the two unique violations are told apart. No database text is ever shown (Req 6.15). The map returns a discriminated result `{ kind: "field"|"redirectHome"|"generic", key?: StringKey }` so the caller shows a field message, redirects, or shows the generic message.

### Shared profile column list (Req 4.12)

```ts
// src/lib/supabase/columns.ts
export const PUBLIC_PROFILE_COLUMNS =
  "id, type, handle, display_name, bio, avatar_path, cover_path, city, country, dot_colour, theme, what_i_do, created_at, updated_at" as const;
```

This is exactly the set granted to `anon`/`authenticated` on `profiles` (confirmed in migration 5's `grant select (...)`). Private fields (`owner_user_id`, `preferred_language`, `mode_2006`, `tags_text`, `search_tsv`) are never selected directly; `preferred_language` and `mode_2006` come only through `my_profiles()`.

### Sign in and callback

- `/sign-in`: email field + "send link" button; a client component calls `supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: <site>/auth/callback?next=<validated> } })`. On success, rate limit, or Auth error, it shows the same "check your email" message (Req 2–4). Invalid email is caught by Zod before any request (Req 5.3). The Google button renders only when the server passes `googleEnabled` (from `AUTH_GOOGLE_ENABLED === "true"`, read server-side only, Req 5.5, 5.6, 5.16).
- `/auth/callback/route.ts`: exchanges the code for a session (`exchangeCodeForSession`); on a missing/expired/invalid code redirects to `/sign-in` with `t("auth.linkExpired")` (Req 5.10); otherwise routes by `getOnboardingState()` (Req 5.8, 5.9). The `next` path is accepted only if same-origin (below); when it is missing or rejected, the default is `/home` (Req 5.11).
- **`isSafeReturnPath(p)`**: accept only a string that starts with a single `/` and not `//` or `/\`; reject everything else (absolute URLs, protocol-relative, backslash tricks). Used by both `/sign-in` and the callback (Req 5.11).

## Data Models

### terms_acceptances migration

```sql
create table public.terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  document_name text not null,
  document_version text not null,
  accepted_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint terms_acceptances_name_valid
    check (document_name = any (array['terms','privacy']::text[])),      -- case sensitive (Req 7.14, 7.15)
  constraint terms_acceptances_uq
    unique (user_id, document_name, document_version)                    -- Req 7.13
);

create index terms_acceptances_user_id_idx on public.terms_acceptances (user_id);  -- Req 7.11

alter table public.terms_acceptances enable row level security;
revoke all on table public.terms_acceptances from anon, authenticated;            -- Req 7.8
grant select, insert on table public.terms_acceptances to authenticated;          -- no update/delete (Req 7.9)

create policy terms_acceptances_select_own on public.terms_acceptances
  for select to authenticated using ((select auth.uid()) = user_id);              -- Req 7.6
create policy terms_acceptances_insert_own on public.terms_acceptances
  for insert to authenticated with check ((select auth.uid()) = user_id);         -- Req 7.3, 7.7
```

Notes:
- No `updated_at` (rows are immutable, so no `set_updated_at` trigger), so the Spec 00 assertion on which tables carry `updated_at` stays true unchanged.
- The exact 25-table `set_eq` in `supabase/tests/01_schema.test.sql` becomes false once this table exists. Per Dominic's decision it is updated to the exact 26-table set including `terms_acceptances`; it stays an exact-set equality check. See "Resolved points and notes" item 1. The new table's own facts are proven in `17_terms_acceptances.test.sql`.
- `document_name` uses a `check (= any(array[...]))`, which compares case-sensitively, so `Terms`/`TERMS` are rejected (Req 7.14, 7.15). `user_id` is set by the app to `auth.uid()`; the insert policy enforces it equals the caller (Req 7.3). `accepted_at`/`created_at` default to `now()` (Req 7.4). The `on delete cascade` meets Req 7.10. Only `select, insert` are granted, and no update/delete policy exists, so updates/deletes are denied (Req 7.9). The security advisor shows the Advisor_Baseline and nothing new, because no function is added (Req 7.12, OQ-5).

Current document versions live in `src/config/site.ts` (`legal.termsVersion`, `legal.privacyVersion`), the single source the app reads when writing and when checking Onboarded_User.

### reserved_handles migration (final route list settled here)

Existing rows (migration 4): `api, app, admin, auth, login, logout, signup, settings, search, circles, notifications, edit, help, about, terms, privacy, pavio, www, static, _next, demo`.

**Top-level routes this spec introduces**, and whether a reserved row is required:

| Segment | Serves | Matches `^[a-z][a-z0-9_]{2,29}$`? | Already reserved? | Add row? |
|---|---|---|---|---|
| `sign-in` | sign in page | no (hyphen) | — | no — format check protects it (Req 8.2) |
| `sw.js` → `sw` | service worker | no (2 chars) | — | no — format check protects it (Req 8.2) |
| `auth` | callback group | yes | yes | no |
| `api` | route handlers | yes | yes | no |
| `onboarding` | onboarding | yes | no | **yes** |
| `offline` | offline page | yes | no | **yes** |
| `home` | App_Shell home (`(app)/home/page.tsx`) | yes | no | **yes** |
| `serwist` | SW route, only if `@serwist/turbopack` is chosen | yes | no | **yes, Turbopack case only** |
| `manifest` (`manifest.webmanifest`) | PWA manifest | yes | no | **yes** |
| `robots` (`robots.txt`) | robots | yes | no | **yes** |
| `sitemap` (`sitemap.xml`) | sitemap | yes | no | **yes** |
| `icons` | PWA icons folder | yes | no | **yes** |
| `favicon` (`favicon.ico`) | favicon | yes | no | **yes** |
| `brand` (`public/brand/`) | brand asset folder | yes | no | **yes** |
| `terms`, `privacy` | legal pages | yes | yes | no |

Final list (Dominic's decision): the migration inserts the nine words `onboarding, offline, home, manifest, robots, sitemap, icons, favicon, brand` (Req 8.5, 8.6), plus `serwist` if the Serwist check picks `@serwist/turbopack`. None is already in the table, so all are new and `reserved_handles` holds 30 words afterwards (31 in the Turbopack case). `brand` is reserved because `public/brand/` sits at the top level and matches the handle format; `home` is the App_Shell home route; `manifest` covers `/manifest.webmanifest`.

**Ordering.** This migration is written and applied after the Serwist check has settled the routes, so its word list matches the real tree in one migration.

```sql
insert into public.reserved_handles (word) values
  ('onboarding'), ('offline'), ('home'), ('manifest'),
  ('robots'), ('sitemap'), ('icons'), ('favicon'), ('brand');
  -- Turbopack case only: add ('serwist') to this same statement.
```

This is a new migration; no applied migration is edited (Req 8.3). The same commit updates the exact reserved-word `set_eq` in `01_schema.test.sql` from 21 to 30 words, or 31 with `serwist` (item 1 of "Resolved points and notes").

**Source of truth.** The reserved list is defined only by the `insert into public.reserved_handles` statements in `supabase/migrations/`. The route coverage test (below, Property 3) parses those files; it keeps no copy of the list.

### Route coverage check (`src/lib/supabase/reserved-handles.test.ts`)

A Vitest unit test in the `unit` project, so it runs in `npm test` with no database connection (Req 1.16 still holds: it reads a few directories and files). It proves Req 8.1 for the real tree, not just for the routes this design lists, so a route added later without a reserved row fails `npm test`.

1. **Reserved set.** Read every `supabase/migrations/*.sql` file. For each `insert into public.reserved_handles (word) values … ;` statement, collect every `'<word>'` literal. The test also asserts that no migration contains `delete from public.reserved_handles`, `update public.reserved_handles` or `truncate … reserved_handles`, so the union of inserts is the real set. `// shortcut: reads inserts only; if a migration ever removes a word, extend the parser instead of deleting this guard.`
2. **Top-level names from `src/app`.** Read the entries of `src/app` (names compared as-is, no lowercasing):
   - A directory whose name is a route group `(name)` is descended into, and its entries are read by the same rules (recursively for nested groups).
   - Skip dynamic segments (`[handle]`, `[...x]`, `[[...x]]`), private folders (`_x`), parallel-route slots (`@x`) and intercepting folders (`(.)x`, `(..)x`). None of these is a literal URL segment.
   - Skip dotfiles, `*.test.*` files, and files whose stem (text before the first `.`) is a non-route file: `layout`, `page`, `template`, `default`, `loading`, `error`, `global-error`, `not-found`, `route`, `globals`.
   - Any other directory yields its name. Any other file yields its stem, so metadata files map to their URL name: `manifest.ts` → `manifest`, `robots.ts` → `robots`, `sitemap.ts` → `sitemap`, `favicon.ico` → `favicon`, `icon.png` → `icon`, `sw.ts` → `sw`.
3. **Top-level names from `public/`.** Every entry except dotfiles yields its name with the extension stripped (stem before the first `.`): `brand`, `icons`, `favicon.ico` → `favicon`, `sw.js` → `sw`.
4. **Assert.** Keep each name that matches `^[a-z][a-z0-9_]{2,29}$` and assert it is in the reserved set, listing every missing name in the failure message. Names that fail the format (`sign-in`, `sw`, `apple-icon`) are dropped, because the database format check protects them (Req 8.2).
5. **Sanity guards** against a vacuous pass: the discovered names include `auth` and `onboarding`, and the reserved set includes `api`.

For the layout in this design, the check finds `manifest, robots, sitemap, offline, terms, privacy, home, onboarding, auth, brand, icons` (plus `favicon` if a favicon file is added, and `serwist` in the Turbopack case) and all are reserved after the new migration. This test is what enforces the Serwist rule: with `@serwist/turbopack`, the `serwist` segment fails it until `serwist` is in the migration; with `@serwist/next`, `public/sw.js` yields `sw`, which fails the format and needs no row.

### Design tokens → Tailwind v4 and shadcn

Tokens are CSS variables in `globals.css` under `@theme` (Tailwind v4 reads them as utilities, Req 2.1). Brand blue, brand terracotta, terracotta text and link-on-dark are constant across modes (Req 2.2). Neutrals, semantics and the six dot colours take their light values at `:root` and their dark values under `.dark` (Req 2.3).

```css
@import "tailwindcss";
@theme {
  --color-brand-blue: #2850F0;
  --color-brand-terracotta: #C8553D;
  --color-terracotta-text: #A83F2B;
  --color-link-on-dark: #609AF8;
  --color-canvas: #FAF7F2;      --color-surface: #FFFFFF;      --color-surface-subtle: #F1ECE3;
  --color-text: #1C1A17;        --color-text-secondary: #57524A;
  --color-border: #DDD5C7;      --color-border-input: #8A8175;
  /* dot palette light */
  --color-dot-terracotta: #C8553D; --color-dot-cherry: #B3263B; --color-dot-mustard: #93751A;
  --color-dot-jade: #348965;       --color-dot-lagoon: #208497; --color-dot-violet: #9662BC;
  --radius-card: 12px;             /* cards (Req 2.8) */
  --radius-pill: 9999px;           /* pill buttons */
}
.dark {
  --color-canvas: #151413;      --color-surface: #1F1D1B;      --color-surface-subtle: #2A2724;
  --color-text: #F4EFE6;        --color-text-secondary: #B5AEA4;
  --color-border: #38342F;      --color-border-input: #6E685F;
  --color-dot-terracotta: #D17461; --color-dot-cherry: #E0566A; --color-dot-mustard: #AD8A1F;
  --color-dot-jade: #3C9F76;       --color-dot-lagoon: #259AB1; --color-dot-violet: #A77BC6;
}
```

shadcn variables (`--background`, `--foreground`, `--primary`, `--ring`, `--radius`, …) map onto these tokens in `globals.css`: `--primary: var(--color-brand-blue)`, `--ring: var(--color-brand-blue)` (brand-blue focus ring, Req 2.17), `--background: var(--color-canvas)`, `--radius: var(--radius-card)`. shadcn is initialised with `npx shadcn init`; only the components a screen uses are added (Req 2.6, 2.7). Buttons get the pill radius, cards 12px.

Fonts via `next/font/local` (self-hosted, Req 2.4, 2.5): Dongle (wordmark — used only through logo files, not live text), Bricolage Grotesque (headings), Inter (body/UI). Each exposes a CSS variable wired into `@theme` (`--font-sans: Inter`, `--font-heading: Bricolage Grotesque`). The `Logo` component renders the `light` brand file on light backgrounds and the `dark` file on dark (Req 2.10), reading the resolved theme.

Touch targets ≥44px and a 360→1440px mobile-first layout are enforced by component defaults and reviewed by the design-reviewer (Req 2.18, 2.19). Contrast ratios (Req 2.16) are a property of the chosen hex values and are checked by the design-reviewer, not in code.

### Theme and language

**Theme (OQ-13, OQ-15).** Theme_Mode (`light`/`dark`/`system`) lives only in the Theme_Cookie (Req 2.14). The root layout reads it server-side: a cookie of `light`/`dark` renders that class on `<html>` (Req 2.15); no cookie renders `light` as a fixed default (Req 2.20). A single inline `<script nonce={nonce}>` in `<head>` runs before first paint: if there is no explicit cookie it reads `matchMedia("(prefers-color-scheme: dark)")` and adds the `dark` class, so a dark-preference user sees no light flash (Req 2.13, 2.21). The script carries the request nonce (Req 12.13). The theme toggle is a client component that sets the cookie and updates the class; `parseThemeMode(raw)` falls back to `system` for unknown values (Req 14.6). No database column, no `next-themes`.

**Language.** Signed-out: Language_Cookie, default `en` (Req 3.10, 3.13). Signed-in with a person profile: `preferred_language` on the profile, read through `my_profiles()` (Req 3.11, 3.12); switching language while acting as a business still writes the person profile's `preferred_language` and no business row (Req 3.16, 3.17). The layout sets `<html lang>` to the resolved language (Req 3.14). The language switcher appears on landing, sign in, onboarding and the app shell (Req 3.9).

### Service worker (Serwist)

Built with Serwist. Per OQ-1 / Req 11.11–11.12, the first build uses `@serwist/turbopack` (`withSerwist` in `next.config.ts`, a `createSerwistRoute` handler, `app/sw.ts`); if it does not build and register cleanly, fall back to `next build --webpack` with `@serwist/next` 9.6.0. The chosen outcome is recorded in a decision (Req 15.8). The Turbopack path adds a top-level `serwist` route segment; that word goes into the reserved handles migration and the proxy matcher exclusion. The webpack fallback adds no such segment.

Caching rules (Req 11.5–11.10):

- **Precache only** the static build assets, the brand/icon files, the self-hosted fonts and the Offline_Page (`/offline`). Nothing else is precached.
- **No runtime caching of navigations at all.** The Serwist config uses an empty (or asset-only) `runtimeCaching` list, so navigations and data requests are network-only by default. This is the simplest way to guarantee no authenticated HTML or API response is ever stored (Req 11.6, 11.7, 11.10): there is no cache entry to leak because navigations are never written. A `NetworkOnly` rule explicitly covers `/api/*`, the `(app)` routes, `/auth/*`, `/sign-in`, `/onboarding`, the Supabase URL and any URL carrying a Storage signed-URL token (`?token=` / `/object/sign/`), so the intent is also stated, not merely implied (Req 11.6–11.8).
- **Offline fallback.** A `fallbacks` entry serves `/offline` when a document navigation fails with no network (Req 11.9).
- The app additionally sends `Cache-Control: private, no-store` on every `(app)` response (set in the `(app)` layout's route segment config / response headers), so no shared cache stores signed-in HTML (Req 11.6, 11.10).

The Manifest (`app/manifest.ts`) declares the product name from Site_Config, `start_url`, `display: "standalone"`, theme and background colours from the tokens, and the 192/512 icons (Req 11.1). Apple touch icon and iOS meta tags come from `appleWebApp` metadata (Req 11.2). HTTPS + manifest + SW meet Chrome installability (Req 11.3).

### Security headers (`src/lib/security/headers.ts` + `next.config.ts`)

CSP is built per request in `proxy.ts` with the nonce (dynamic values cannot live in static `next.config` headers). The static, non-nonce headers (HSTS, Referrer-Policy, X-Content-Type-Options, Permissions-Policy) are set in both `next.config.ts` `headers()` and re-asserted in `proxy.ts` for matched routes.

```
Content-Security-Policy:
  default-src 'self';
  script-src 'self' 'nonce-<nonce>' 'strict-dynamic'<dev: 'unsafe-eval'>;
  style-src 'self' 'nonce-<nonce>'<dev: 'unsafe-inline'>;
  img-src 'self' blob: data: <NEXT_PUBLIC_SUPABASE_URL>;        /* Supabase Storage images */
  font-src 'self';
  connect-src 'self' <NEXT_PUBLIC_SUPABASE_URL> <wss form of the Supabase URL>;  /* REST + Realtime */
  object-src 'none'; base-uri 'self'; form-action 'self';
  frame-ancestors 'none'; upgrade-insecure-requests;
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
Referrer-Policy: strict-origin-when-cross-origin
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(), microphone=(), geolocation=(), browsing-topics=()
```

`frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'` meet Req 12.2; the script-src has no `'unsafe-inline'` (Req 12.12). `connect-src` names the Supabase URL and its `wss://` form (Req 12.1); `img-src` names the Supabase URL for Storage (Req 12.1). `next.config.ts` sets `productionBrowserSourceMaps: false` (Req 12.4). The only `NEXT_PUBLIC_` vars are `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` (Req 12.5); `AUTH_GOOGLE_ENABLED` and all secrets are server-only. Because every page carries a nonce, landing and legal pages render dynamically (Req 12.14, `await connection()` or reading `headers()`), the accepted trade-off of decision 005.

Server actions and route handlers validate input with Zod and return a typed failure with a translated message on invalid input, writing nothing (Req 12.6, 12.7). No `dangerouslySetInnerHTML` (Req 12.8). Unexpected errors are caught at the action/route boundary, logged without personal data or secrets, and shown as a generic translated message (Req 12.9). Only the four essential cookies are set (Req 12.10).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — a formal statement about what the system should do. Properties bridge human-readable specifications and machine-verifiable guarantees.*

Only two parts of this spec are pure, input-varying logic with a universal invariant worth property-based testing (fast-check): Properties 1 and 2. Property 3 is a real invariant over the repository's actual file tree; random generation adds nothing there, so it is checked by one plain example-based Vitest test over every real name, not fast-check. The remaining universals in the requirements are over fixed finite domains (string parity, `t()`) and are tested exhaustively as unit tests; the rest is database behaviour (pgTAP) or browser behaviour (Playwright), listed in the Testing Strategy.

### Property 1: Handle validation agrees with the database regex

*For all* strings `s`, the onboarding Zod handle schema accepts `s` if and only if `s` matches `^[a-z][a-z0-9_]{2,29}$` — the same regex the `profiles_handle_format` check enforces.

**Validates: Requirements 6.7, 7, 14.5** — fast-check, in `tests/property/handle.property.test.ts`.

### Property 2: The acting profile is always one the user manages

*For all* lists of Managed_Profiles that include the person profile and *for all* Acting_Cookie values (including ids absent from the list, malformed strings and `undefined`), `pickActingProfile(managed, cookieValue)` returns a profile that is a member of `managed`; when the cookie value is not the id of a member, it returns the person profile.

**Validates: Requirements 9.2, 9.3, 9.4, 14.3, 14.4** — fast-check, in `tests/property/acting-as.property.test.ts`.

### Property 3: Every top-level route or public name that passes the handle format is reserved

*For all* top-level names the app serves (the `src/app` segments after descending into route groups, and the `public/` entries with extensions stripped, as defined in "Route coverage check"), if the name matches `^[a-z][a-z0-9_]{2,29}$` then it is a word inserted into `public.reserved_handles` by the migrations in `supabase/migrations/`.

**Validates: Requirements 8.1, 8.2** — plain example-based Vitest test over the real tree, in `src/lib/supabase/reserved-handles.test.ts` (no fast-check, no database).

## Error Handling

- Expected failures (invalid input, reserved/taken handle, not signed in, not a managed profile) return a typed result and show a translated message; they do not throw (per `CODE_STYLE.md`). The Error_Map table above maps each database error to a `StringKey`; no raw database text reaches the user (Req 6.15, 12.9).
- A private item and a missing item are indistinguishable: `app/not-found.tsx` is the single 404 response used both for a route that does not exist and, by later specs, for an item the viewer may not see, so both return status 404 and the same page (Req 10.10, 10.11).
- Unexpected render errors show `app/error.tsx`: a friendly translated page with a link back to the landing page and no error detail (Req 10.12).
- A handle with capitals or bad characters is caught by Zod before the request; if it still reaches the database it fails `profiles_handle_format` with `23514` → `onboarding.handleInvalid` (never rewritten, per Spec 00 D-6).

## Testing Strategy

Four layers, per `testing.md`. The Property_Suite is **not** run as a check for this spec (Req 14.15); the two new property files are run only when acting-as or handle logic changes.

**Vitest projects (Req 1.14, OQ-12).** `vitest.config.ts` defines two projects so `npm test` runs units only and finishes under 60s (Req 1.16), while `npm run test:property` keeps its current behaviour (`vitest run tests/property`, Req 1.15):

```ts
export default defineConfig({
  test: {
    projects: [
      { test: { name: "unit", include: ["src/**/*.test.ts"], environment: "node" } },
      { test: { name: "property", include: ["tests/property/**/*.test.ts"],
                 testTimeout: 300_000, hookTimeout: 120_000, fileParallelism: false } },
    ],
  },
});
```

`npm test` runs `vitest run --project unit`; `npm run test:property` runs `vitest run --project property` (same files and settings as before, Req 1.15). This preserves the existing property files unchanged.

**Unit tests** (`src/**/*.test.ts`, Req 14.1–14.6):
- `i18n/index.test.ts`: `t()` returns the right string per key/language; iterate every key in both languages asserting a non-empty string; `en` and `sw` key sets are equal; unknown key returns the key (Req 14.1, 14.2, 3.8).
- `acting-as/helper.test.ts`: `pickActingProfile` returns the person for a forged id, a malformed cookie and a missing cookie (Req 14.3).
- `theme.test.ts` / language: `parseThemeMode` and `parseLanguage` map known labels to themselves and unknown values to `system` / `en` (Req 14.6).
- `auth/schema.test.ts`: `isSafeReturnPath` accepts `/path`, rejects `//evil`, `http://evil`, protocol-relative and backslash paths (Req 5.11).
- `src/lib/supabase/reserved-handles.test.ts`: the route coverage check (Property 3, Req 8.1, 8.2). Reads `src/app`, `public/` and `supabase/migrations/` from disk; no database connection, so it runs in `npm test`.

**Property tests** (fast-check, `tests/property/`): Properties 1 and 2 above (Property 3 is the example-based unit test listed above). These are pure-function tests and do not touch the database.

**pgTAP** — `supabase/tests/17_terms_acceptances.test.sql`, wrapped in `begin; … rollback;`, simulating users with `set_config('request.jwt.claims', …, true)` + `set local role`, as in `00_canary.test.sql` (Req 14.7, 14.8). It proves: a user reads and inserts only their own rows; `anon` cannot read or write; update and delete are denied for a signed-in user; the `(user_id, document_name, document_version)` unique constraint; the case-sensitive `document_name` check rejects `Terms`/`TERMS`; the `user_id` index exists; `on delete cascade` removes a login's rows (Req 7.5–7.11, 7.13–7.15). A second assertion block proves each newly reserved word (`onboarding, offline, home, manifest, robots, sitemap, icons, favicon, brand`, plus `serwist` in the Turbopack case) fails a profile insert with `PT422 profile.handle_reserved` (Req 8.4).

`supabase/tests/01_schema.test.sql` is updated so its exact table `set_eq` lists 26 tables (adding `terms_acceptances`) and its exact reserved-word `set_eq` lists 30 words (adding the nine), or 31 with `serwist` in the Turbopack case. Both stay exact-set equality checks; no assertion is loosened to a subset or contains check. Each edit lands in the same commit as the migration that makes it true. After both migrations, `01_schema.test.sql` and `17_terms_acceptances.test.sql` must pass.

**Requirement 8 coverage:** 8.1 and 8.2 by the route coverage unit test (Property 3); 8.4 by `17_terms_acceptances.test.sql`; 8.5 and 8.6 by the exact reserved-word set in `01_schema.test.sql` and the per-word `PT422` block; 8.3 and 8.7 are process rules checked in review.

**Playwright** (`tests/e2e/`, Req 14.9–14.13): the landing page loads at `/` in English and Swahili; a signed-out visitor opening `/home` is redirected to `/sign-in?next=/home`; the sign-in page renders its email field and send button; after the service worker is active, a response for an `(app)` route such as `/home` is absent from every Cache Storage cache (Req 14.12). Any magic-link e2e uses a seeded demo login and exposes no secret (Req 14.13).

**Per-task checks (Req 14.14):** `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the touched pgTAP files, and the security/performance advisors must pass. TypeScript 7 is tested against `next build` and ESLint on the first task; if either fails, the whole repo moves to TypeScript 5.x with exactly one version (Req 1.11–1.13), recorded in a decision.

## Decision records to write (Req 15.6–15.8)

- **005 — CSP nonce** (required by Req 15.7): the per-request nonce approach, no `'unsafe-inline'` for scripts, and the accepted loss of static rendering for the landing and legal pages.
- **006 — Session handling**: `@supabase/ssr` with `proxy.ts` and `getClaims()`, the no-DB acting-as cookie validated against `my_profiles()`.
- **007 — TypeScript version outcome**: whether TypeScript 7 survived `next build` + ESLint or the repo moved to 5.x, with the reason (Req 15.8).
- **008 — Serwist integration outcome**: `@serwist/turbopack` vs the `next build --webpack` + `@serwist/next` fallback, with the reason (Req 15.8).

## Resolved points and notes

1. **Spec 00's `01_schema.test.sql` is updated (Dominic's decision).** Its exact table `set_eq` gains `terms_acceptances` (25 → 26 tables) and its exact reserved-word `set_eq` gains the nine new words (21 → 30), plus `serwist` in the Turbopack case (21 → 31). No assertion is loosened: both remain exact-set equality checks, with no switch to subset or contains checks. Each edit lands in the same commit as the migration that makes it true (the table-set edit with `create_terms_acceptances`, the word-set edit with `reserve_app_route_handles`). This edits a test file, not an applied migration. The edit is recorded in the pull request under **Database changes** and **Notes**, and in the `DEVLOG.md` entry for the task.
2. **Reserved handles (Dominic's decision).** The final added list is `onboarding, offline, home, manifest, robots, sitemap, icons, favicon, brand`, plus `serwist` in the Turbopack case (item 6). None was already present, so all are inserted. `brand`, `home` and `manifest` are kept.
3. **Landing at `/`, app shell at `/home`.** `(public)/page.tsx` and `(app)/page.tsx` would both resolve to `/`, which Next.js rejects. The Landing_Page stays at `/`; the App_Shell home is `(app)/home/page.tsx` at `/home`, which was already reserved. Signed-in Onboarded_Users who land on `/`, finish onboarding or sign in go to `/home`; the auth callback's default `next` is `/home`.
4. **`manifest` vs `manifest.webmanifest`.** `app/manifest.ts` serves `/manifest.webmanifest`; the bare word `manifest` matches the handle format, so it is reserved (Req 8.6).
5. **Source of truth for reserved words.** The migrations in `supabase/migrations/` define the list. The route coverage unit test parses them, and `01_schema.test.sql` pins the exact result; no TypeScript copy of the list exists.
6. **Serwist route segment (for the Serwist task).** The `@serwist/turbopack` guide places its route handler at `app/serwist/[path]/route.ts` ([Serwist Turbopack guide](https://serwist.pages.dev/docs/next/turbo)). That adds a top-level segment `serwist`, which matches the handle format. Resolution: the reserved handles migration is written after the Serwist check settles the routes. If `@serwist/turbopack` is chosen, `serwist` is added to that same migration and excluded in the proxy matcher (and `isAssetPath`) like the `sw.js` path. If the `@serwist/next` webpack fallback is chosen, it emits `public/sw.js` (stem `sw`, fails the format), so `serwist` is not added. The route coverage test enforces this either way.
