# Implementation Plan: 01 App Foundation

## Overview

This plan builds the Pavio app shell around the Spec 00 database in small steps on the branch `spec/01-app-foundation`. It starts with the two toolchain checks that settle the route list (TypeScript 7 under `next build` and ESLint, then `@serwist/turbopack` or the webpack fallback). It then covers tooling and config, design tokens and shadcn, translations, the Supabase clients and the `proxy.ts` session refresh, sign in, onboarding with the `terms_acceptances` migration, acting as, the app shell, legal pages and the PWA. After those, the reserved handles migration runs once every top-level route and `public/` entry exists. The plan ends with the CSP nonce and security headers, end to end tests, documents, the Dominic_Steps for Vercel and the Swahili review, the three reviewers and the pull request.

Implementation languages: TypeScript (strict) with Next.js 16.4.x App Router and React 19.3.1 for the app; SQL for the two migrations and pgTAP tests.

Tasks marked **STOP — ask Dominic** need Dominic's accounts, credentials or approval. At such a task, stop, show Dominic the numbered steps, and wait for his answer before continuing. Never invent, print or ask him to paste a credential into the chat. Never edit `.env` or `.env.local`; Dominic edits his own `.env.local`.

Every task ends with the **Close-out** in Notes. A task that touches the database also follows the **Migration_Workflow** in Notes.

## Tasks

- [x] 1. Branch, working tree and spec documents
  - [x] 1.1 Confirm the branch and the working tree
    - Run `git branch --show-current` and confirm it prints `spec/01-app-foundation`, then run `git fetch` and `git log --oneline -1 origin/main` and confirm the branch starts from the current `origin/main` (Dominic already verified this)
    - Run `git status` and confirm that the only changes are the untracked `.kiro/specs/01-app-foundation/` files plus two unrelated changes: the modified `.kiro/specs/00-database-foundation/tasks.md` and the untracked `docs/kiro-prompts/01-app-foundation.md`
    - **STOP — ask Dominic** how to handle those two unrelated files before the first commit:
      1. Show him `git diff --stat .kiro/specs/00-database-foundation/tasks.md` (statistics only).
      2. Ask whether to (a) commit the 00 tasks change on its own as `docs(kiro): update spec 00 task status`, (b) leave it uncommitted, or (c) do something else he names.
      3. Ask whether to commit `docs/kiro-prompts/01-app-foundation.md` as `docs(kiro): add spec 01 prompt`, or leave it.
      4. Do what he answers. Never stash, reset or discard either file without his say.
    - _Requirements: 16.5_

  - [x] 1.2 Commit the spec 01 documents and push the branch
    - Stage `.kiro/specs/01-app-foundation/requirements.md`, `design.md`, `tasks.md` and `.config.kiro` by path; check `git diff --staged`; commit as `docs(kiro): add spec 01 app foundation documents`
    - Do not edit `requirements.md`, `design.md` or `.config.kiro`
    - Close-out (no code checks exist yet): DEVLOG entry, PROGRESS.md update, `git push -u origin spec/01-app-foundation`
    - _Requirements: 15.2, 16.5_

- [x] 2. Toolchain checks: TypeScript 7 and Serwist (these settle the route list)
  - [x] 2.1 STOP — ask Dominic: approve the libraries the scaffold needs that are not on the approved list
    - Before installing anything, work out which packages the scaffold, Tailwind 4, shadcn and Serwist need beyond the Approved_Libraries. Likely candidates: `react-dom` (19.3.1, paired with `react`), `@types/react`, `@types/react-dom`, `@tailwindcss/postcss` and `postcss` (Tailwind 4 with Next.js), `tw-animate-css` (added by `npx shadcn init`), `esbuild` (if `@serwist/turbopack` lists it as a peer dependency), and any font source package
    - Steps for Dominic:
      1. Read the list, with one line per package saying why it is needed and the exact version.
      2. Approve or reject each package.
      3. Say where the self-hosted font files for Dongle, Bricolage Grotesque and Inter for `next/font/local` should come from (for example the Open Font License files from Google Fonts, committed under `src/app/fonts/`). Or say whether `next/font/google` is acceptable: it downloads the fonts at build time and serves them from the app's own origin.
    - Install only the approved packages. If a later task finds that it needs another package, stop again with the same steps
    - No commit
    - _Requirements: 1.8, 1.9, 2.4, 2.5_

  - [x] 2.2 Scaffold Next.js into the existing repository and run the TypeScript 7 check
    - Do not run `create-next-app` or any generator that overwrites `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore` or `.kiro/`; merge by hand
    - Install `next` 16.4.x, `react` and `react-dom` 19.3.1, `eslint` 10.16.0 and `eslint-config-next` (all pinned to exact versions)
    - Merge into `tsconfig.json`: `"jsx"`, the `next` plugin, `"paths": { "@/*": ["./src/*"] }`, `"strict": true`, and `include` covering `src/`, `tests/property/`, `tests/e2e/`, `supabase/seed/`, `vitest.config.ts`, `next-env.d.ts` and `.next/types/**/*.ts`
    - Add `next.config.ts` with `productionBrowserSourceMaps: false`, a minimal `src/app/layout.tsx` and a placeholder `src/app/(public)/page.tsx`, the empty folders `src/components/`, `src/features/` and `src/config/`, and `eslint.config.mjs` (flat config with `eslint-config-next`)
    - Add the scripts `dev`, `build`, `start` and `lint` to `package.json`; leave `test:property`, `seed`, `seed:verify` and `typecheck` exactly as they are
    - Confirm that `.gitignore` already covers `.next/`, `next-env.d.ts`, `*.tsbuildinfo`, `playwright-report/` and `test-results/` (it does today)
    - Run `npm run build` and `npm run lint` with the repository's TypeScript 7 and note whether each passes
    - If either fails because of TypeScript 7: replace `typescript` with one pinned TypeScript 5.x release for the whole repository (one version only, Req 1.13), confirm `npm run typecheck` runs that version (`npx tsc -v`), and re-run typecheck, build and lint
    - Write `docs/decisions/007-typescript-version.md` (context, decision, consequences) with the TypeScript version kept and the exact error if TypeScript 7 failed
    - Commits: `build(kiro): scaffold next.js app router into existing repo`; if the fallback ran, `build(kiro): move repository to typescript 5.x`; `docs(kiro): record typescript version decision`
    - Close-out (typecheck, build, lint; no unit tests yet)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.10, 1.11, 1.12, 1.13, 12.4, 15.8_

  - [x] 2.3 Run the Serwist check: `@serwist/turbopack` first, webpack fallback second
    - Install `@serwist/turbopack` and `serwist` 9.6.0, wrap `next.config.ts` with `withSerwist`, add `src/app/sw.ts` (a minimal precache only service worker for now) and `src/app/serwist/[path]/route.ts` (`createSerwistRoute`), and register the worker from the root layout
    - Run `npm run build`. Start `npm run start` as a background process, confirm the service worker script is served with status 200 and a JavaScript content type, and confirm in headless Chromium (install `@playwright/test` 1.65.1 here and add a minimal `playwright.config.ts` with a `webServer`) that `navigator.serviceWorker.ready` resolves. Stop the background process
    - If the build, the served script or the registration is not clean: remove `@serwist/turbopack` and the `serwist/` route, install `@serwist/next` 9.6.0, set the `build` script to `next build --webpack`, emit `public/sw.js`, and repeat the same checks
    - Write `docs/decisions/008-serwist-integration.md` with the integration used, the reason, and the resulting top-level segment (`serwist` with Turbopack; none with webpack, because `public/sw.js` yields `sw`, which fails the handle format). This outcome sets the final reserved word list for task 14 and the matcher exclusion in task 6.2. Record it in PROGRESS.md
    - Keep the registration check as the first test in `tests/e2e/sw-cache.spec.ts`, which task 16.2 extends
    - Commits: `build(pwa): add serwist service worker build with <turbopack|webpack>`; `test(pwa): check the service worker registers`; `docs(pwa): record serwist integration decision`
    - Close-out (typecheck, build, lint)
    - _Requirements: 11.4, 11.11, 11.12, 15.8_

- [ ] 3. Tooling and config
  - [x] 3.1 Split Vitest into projects, add the test scripts and the config files
    - Rewrite `vitest.config.ts` with two projects: `unit` (`src/**/*.test.ts`, node environment) and `property` (`tests/property/**/*.test.ts` with the current `testTimeout: 300_000`, `hookTimeout: 120_000`, `fileParallelism: false`); keep `watch: false`
    - Add `"test": "vitest run --project unit"` and `"test:e2e": "playwright test"`. Leave `"test:property": "vitest run tests/property"` byte for byte unchanged: with projects, that path filter still selects exactly the property files. The design's `--project property` form is not needed
    - Prove Req 1.15 without running the suite: capture `npx vitest list tests/property` before and after the change and confirm the file and test lists are identical. Do not run `npm run test:property`
    - Add `src/config/site.ts` (name, tagline, domain `pavio.world`, brand colours, `legal.termsVersion` and `legal.privacyVersion`) and `src/config/flags.ts` (`stories`, `groups`, `chat`, `activity`, `mode2006`, `aiThemes`, all `false`)
    - Add `src/config/flags.test.ts`, which asserts the exact six flags and that each is `false`. This is also the first unit test, so `npm test` has something to run
    - Confirm that `npm test` finishes in under 60 seconds and runs no file from `tests/property/` or `tests/e2e/`
    - Commits: `build(kiro): split vitest into unit and property projects`; `feat(kiro): add site config and feature flags`
    - Close-out
    - _Requirements: 1.5, 1.6, 1.7, 1.14, 1.15, 1.16, 3.1, 3.3_

  - [x] 3.2 Complete the Playwright config
    - Extend `playwright.config.ts`: `testDir: "tests/e2e"`, `baseURL` `http://localhost:3000`, `webServer` running `npm run build && npm run start` with `reuseExistingServer` off in CI, and two Chromium projects: phone at 360 px wide and desktop at 1440 px wide
    - Confirm that `tsconfig.json` type checks `tests/e2e/` and that `npm run test:e2e` runs the registration test from task 2.3
    - Commit: `build(kiro): configure playwright for phone and desktop widths`
    - Close-out (also run `npm run test:e2e`)
    - _Requirements: 1.3, 1.5, 2.19_

  - [x] 3.3 Finish the ESLint setup
    - In `eslint.config.mjs`, ignore `.next/`, `coverage/`, `playwright-report/`, `test-results/`, `supabase/.temp/` and `public/sw.js`; lint `src/`, `tests/` and `supabase/seed/`
    - Turn on `react/no-danger` as an error. The one constant theme script from task 4.3 gets a single `eslint-disable-next-line` comment that gives the reason. No user supplied content is ever rendered that way
    - Commit: `build(kiro): lint app, tests and seed with no-danger rule`
    - Close-out
    - _Requirements: 1.5, 12.8_

- [x] 4. Design system
  - [x] 4.1 Add the design tokens, the fonts and shadcn
    - Load the `modern-web-guidance` skill before writing client side HTML, CSS or JavaScript, and prefer native browser features over packages
    - In `src/app/globals.css`, add the Tailwind 4 `@theme` tokens exactly as listed in the design: brand colours constant across modes, neutrals and dot colours under `:root` and `.dark`, `--radius-card: 12px` and `--radius-pill: 9999px`
    - Load the three fonts with the source Dominic approved in task 2.1 (no third party font host at runtime). Wire `--font-sans` (Inter) and `--font-heading` (Bricolage Grotesque); Dongle appears only inside the logo files
    - Run `npx shadcn init`, then put back any of our files it overwrote. Map `--background`, `--foreground`, `--primary`, `--ring` (brand blue focus ring) and `--radius` onto the tokens. Give buttons the pill radius and cards 12px. Add only the `button` component now; later tasks add each component only when their screen uses it
    - Commits: `style(kiro): add pavio design tokens and self-hosted fonts`; `build(kiro): initialise shadcn mapped to pavio tokens`
    - Close-out
    - _Requirements: 1.17, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.17, 2.18_

  - [x] 4.2 Copy the brand files and add the Logo component
    - Copy the `light`, `dark`, `white` and `black` versions of the `primary`, `secondary`, `wordmark` and `icon` files (`.svg` and `.png`) from `branding/` into `public/brand/`; leave `branding/` unchanged
    - Add `src/components/logo.tsx`, which renders the `light` file on light backgrounds and the `dark` file on dark backgrounds. Read the product name for the `alt` text from Site_Config
    - Commits: `chore(kiro): copy brand logo files into public`; `feat(kiro): add logo component that follows the theme`
    - Close-out
    - _Requirements: 2.9, 2.10, 3.2_

  - [x] 4.3 Add the theme cookie, the no-flash script and the theme control
    - Add `src/features/theme/theme.ts` with `THEME_COOKIE`, `parseThemeMode(raw)` (unknown values become `system`) and the constant inline script string. With no explicit cookie, the script reads `prefers-color-scheme` and adds `dark` before first paint
    - Root layout: read the Theme_Cookie on the server. `light` or `dark` renders that class on `<html>`; no cookie renders `light`. Render `<script nonce={nonce}>` in `<head>`, with the nonce read from the `x-nonce` request header (task 15.2 starts setting it)
    - Add `src/components/theme-toggle.tsx` (client component): light, dark and system; it sets the cookie and updates the class. No database column, no `next-themes`
    - Add `src/features/theme/theme.test.ts`: known values map to themselves, unknown, empty and missing values map to `system`
    - Commits: `feat(kiro): add theme cookie, no-flash script and theme toggle`; `test(kiro): unit test theme mode parsing`
    - Close-out
    - _Requirements: 2.11, 2.12, 2.13, 2.14, 2.15, 2.20, 2.21, 12.10, 12.13, 14.6_

- [ ] 5. Translations
  - [x] 5.1 Add the string catalogue and the T_Helper
    - Add `src/config/strings/en.ts` (`as const`, flat quoted keys) and `src/config/strings/sw.ts` typed `Record<keyof typeof en, string>`. Add keys as each later task needs them, always to both files (the `check-i18n` hook checks this on save)
    - Add `src/lib/i18n/index.ts` with `StringKey`, `Lang`, `t(key, lang)` (falls back to the key), `LANGUAGE_COOKIE` and `parseLanguage(raw)` (unknown values become `en`). `getInterfaceLanguage()` reads only the Language_Cookie, defaulting to `en`, for now; task 9.1 adds the signed-in branch
    - Move the tagline into the catalogue under `landing.tagline` and read it in Site_Config consumers through `t()`, so no component holds a copy of it
    - Add `src/lib/i18n/index.test.ts`: `t()` returns the right string for each language; every key in both languages is a non-empty string; the `en` and `sw` key sets are equal; an unknown key cast past the type returns itself; `parseLanguage` falls back to `en`
    - Commits: `feat(i18n): add english and swahili catalogues and t helper`; `test(i18n): unit test t helper, key parity and language fallback`
    - Close-out
    - _Requirements: 3.4, 3.5, 3.6, 3.7, 3.8, 3.13, 14.1, 14.2, 14.6_

  - [x] 5.2 Add the language switcher for signed-out visitors
    - Add `src/components/language-switcher.tsx` and a server action that validates the language with Zod and writes the Language_Cookie (`httpOnly`, `sameSite: "lax"`, `path: "/"`, `secure` in production). On invalid input it returns a typed failure with a translated message
    - The root layout sets `<html lang>` from `getInterfaceLanguage()`
    - Commit: `feat(i18n): add language switcher storing the choice in a cookie`
    - Close-out
    - _Requirements: 3.9, 3.10, 3.14, 12.6, 12.7, 12.10_

- [ ] 6. Supabase clients and session refresh
  - [x] 6.1 Regenerate the types and add the three clients and the column list
    - Run `supabase gen types typescript --linked > src/lib/supabase/types.ts` (generation was deferred from Spec 00); commit only if there is a diff
    - Add `src/lib/supabase/client.ts` (`createBrowserClient<Database>` with the URL and the publishable key only), `server.ts` (`createServerClient<Database>` from `cookies()`, with a read-only `setAll` wrapped in try/catch for server components) and `admin.ts` (first line `import "server-only"`, reads `SUPABASE_SECRET_KEY`, `persistSession: false`, `autoRefreshToken: false`). Install `@supabase/ssr` 0.12.7 and `server-only`
    - Add `src/lib/supabase/columns.ts` with `PUBLIC_PROFILE_COLUMNS`, exactly the 14 columns granted to `anon` and `authenticated`
    - Add `AUTH_GOOGLE_ENABLED=false` to `.env.example` (the only env file that may be edited)
    - Check: no module imports `admin.ts`, and the secret key name appears only where Req 4.4 allows (search with grep). Temporarily import `admin.ts` from a client component, confirm `npm run build` fails, then remove the import. Commit nothing from this check
    - Commits: `chore(kiro): regenerate supabase types` (if changed); `feat(kiro): add browser, server and admin supabase clients`; `chore(kiro): add auth google flag to env example`
    - Close-out
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.10, 4.11, 4.12, 5.17_

  - [x] 6.2 Add `src/proxy.ts` for the session refresh
    - Export `proxy` from `src/proxy.ts`, as the installed Next.js version documents. Create the Server_Client bound to the request and response cookies, call `await supabase.auth.getClaims()` (never `getSession()`), and return the response `@supabase/ssr` built, so the refreshed cookies and their cache headers reach the browser
    - Use the design's matcher, including the prefetch `missing` rules. Add `serwist` to the exclusions only if task 2.3 chose Turbopack
    - Export `isAssetPath(pathname)` from `src/proxy.ts` and return `NextResponse.next()` early for those paths before any client is created (the second guard)
    - Add `src/proxy.test.ts`: `isAssetPath` is true for `/_next/static/x`, `/_next/image`, `/brand/x.svg`, `/icons/x.png`, `/manifest.webmanifest`, the service worker path, `/favicon.ico`, `/robots.txt` and `/sitemap.xml`, and false for `/`, `/home` and `/sign-in`. Calling `proxy()` with a `NextRequest` for an asset path returns a response with no `Set-Cookie` header
    - Commits: `feat(kiro): refresh supabase session in proxy with asset guard`; `test(kiro): unit test proxy asset guard writes no cookies`
    - Close-out
    - _Requirements: 4.7, 4.8, 4.9, 4.13_

- [ ] 7. Sign in
  - [x] 7.1 STOP — ask Dominic: Supabase Auth URL configuration, magic link expiry and rate limits
    - Steps for Dominic, in the Supabase dashboard for project `pavio` (ref `tmglpalznmyonaynojyy`):
      1. Authentication → URL Configuration → Site URL: set `https://pavio.world`.
      2. Same page → Redirect URLs: add `http://localhost:3000/auth/callback` and `https://pavio.world/auth/callback`.
      3. Authentication → Providers → Email: confirm Email is enabled, and review the email OTP (magic link) expiry. Tell the agent the value he keeps; the default is 3600 seconds.
      4. Authentication → Rate Limits: review the limit for emails sent per hour and the OTP limits, and tell the agent the values he keeps.
      5. In his own `.env.local`, confirm that `NEXT_PUBLIC_SITE_URL=http://localhost:3000` and `AUTH_GOOGLE_ENABLED=false` are set. He edits the file himself, and the agent never reads values out or prints them.
    - Record the expiry and rate limit values he reports (not secrets) for `docs/SECURITY.md` in task 18.1
    - No commit
    - _Requirements: 13.2, 13.5, 13.6_

  - [x] 7.2 STOP — ask Dominic: Resend as the Supabase SMTP provider and the support mailbox
    - Steps for Dominic:
      1. In Resend, add and verify the domain `pavio.world`, adding the DNS records Resend shows at his DNS host.
      2. In Resend, create an API key with sending access only. Do not share it with the agent.
      3. In Supabase → Authentication → Emails → SMTP Settings for `pavio`: enable custom SMTP. Host `smtp.resend.com`, port `465`, username `resend`, and the API key from step 2 as the password, typed by him. Use a sender address on `pavio.world` that he chooses, with sender name `Pavio`.
      4. Send himself a test magic link from `http://localhost:3000/sign-in` once task 7.4 is done, and confirm it arrives from the Resend sender.
      5. Create the mailbox `support@pavio.world` with the mail provider he chooses, and confirm it receives mail.
    - No commit
    - _Requirements: 13.3, 13.5, 13.6_

  - [x] 7.3 Add the auth schemas and `isSafeReturnPath`
    - Add `src/features/auth/schema.ts`: a Zod email schema, and `isSafeReturnPath(p)`, which accepts only a string that starts with a single `/` and does not start with `//` or `/\`
    - Add `src/features/auth/schema.test.ts`: accepts `/home` and `/home?x=1`; rejects `//evil.com`, `/\evil.com`, `http://evil.com`, `https://evil.com`, `javascript:alert(1)`, an empty string and `home`. Also cover the email schema's valid and invalid cases
    - Commits: `feat(auth): add email schema and safe return path check`; `test(auth): unit test safe return path and email validation`
    - Close-out
    - _Requirements: 5.3, 5.11, 12.6_

  - [x] 7.4 Build the sign in page with magic link and the Google button behind the flag
    - Confirm with Dominic before writing: the design names both a server action (`features/auth/actions.ts` `sendMagicLink`) and a client component calling `signInWithOtp`. The plan defaults to the server action, so the Zod check runs on the server and the response stays the same in every case
    - Add `src/app/(public)/sign-in/page.tsx` and `src/features/auth/actions.ts`. `sendMagicLink` validates the email and the `next` path with Zod and calls `signInWithOtp` with `emailRedirectTo` set to `<NEXT_PUBLIC_SITE_URL>/auth/callback?next=<validated>`. It returns the same translated "check your email" result on success, on an Auth error and on a rate limit. An invalid email returns a translated validation message and sends no request
    - The page reads `process.env.AUTH_GOOGLE_ENABLED === "true"` on the server only and passes `googleEnabled`. When true, it shows "Continue with Google", which calls the `signInWithGoogle` action (`signInWithOAuth`, `redirectTo` set to the callback URL) and redirects to the URL it returns
    - Show the language switcher and the theme toggle. Show the translated "link expired" message when the page is reached with the callback's error parameter. Add the shadcn `input` and `label` components
    - Commits: `feat(auth): add sign in page with magic link`; `feat(auth): show google sign in only when the server flag is true`
    - Close-out
    - _Requirements: 3.9, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.11, 5.15, 5.16, 12.5, 12.6, 12.7, 12.9_

  - [x] 7.5 Add the auth callback route
    - Add `src/app/auth/callback/route.ts`. Exchange the code with `exchangeCodeForSession`. For a missing, expired or invalid code, redirect to `/sign-in?error=link_expired`. Otherwise redirect to the validated `next` path, or to `/home` by default. Task 8.6 adds routing by onboarding state
    - Log unexpected errors with no email address, token or code
    - Commit: `feat(auth): add auth callback route`
    - Close-out
    - _Requirements: 5.7, 5.9, 5.10, 5.11, 12.9_

  - [x] 7.6 Add sign out and the auth gate for `(app)` routes
    - Add `src/app/auth/sign-out/route.ts` as a `POST` handler that calls `signOut()` and redirects to `/`. Task 9.4 adds deleting the Acting_Cookie
    - In `src/proxy.ts`, use the verified claims to redirect a request for an `(app)` route (`/home`, `/onboarding`) with no session to `/sign-in?next=<path>`. Copy the Supabase cookies and cache headers onto the redirect response
    - Add a unit test in `src/proxy.test.ts`: with no session, `/home` redirects to `/sign-in?next=%2Fhome`, and `/`, `/sign-in`, `/terms`, `/privacy` and `/offline` pass through
    - Commits: `feat(auth): add sign out route`; `feat(auth): redirect signed out visitors from app routes to sign in`; `test(auth): unit test the app route gate`
    - Close-out
    - _Requirements: 5.12, 5.13, 5.15_

  - [~] 7.7 STOP — ask Dominic: Google OAuth client and the Google provider in Supabase Auth
    - Steps for Dominic:
      1. In Supabase → Authentication → Providers → Google for `pavio`, copy the "Callback URL (for OAuth)" shown there. It should be `https://tmglpalznmyonaynojyy.supabase.co/auth/v1/callback`.
      2. In Google Cloud Console, in a project he owns, set up the OAuth consent screen (app name Pavio, support email `support@pavio.world`, authorised domain `pavio.world`).
      3. Create an OAuth client ID of type "Web application". Add the authorised JavaScript origins `http://localhost:3000` and `https://pavio.world`, and the authorised redirect URI from step 1.
      4. Paste the client ID and client secret into the Supabase Google provider page himself, enable the provider and save. Do not share either value with the agent.
      5. Set `AUTH_GOOGLE_ENABLED=true` in his own `.env.local`, restart `npm run dev`, and confirm that "Continue with Google" appears on `/sign-in` and signs him in.
    - No commit
    - _Requirements: 5.5, 13.1, 13.5, 13.6_

- [ ] 8. Onboarding and the `terms_acceptances` table
  - [~] 8.1 Add the `create_terms_acceptances` migration with its pgTAP test and the schema test edit
    - Confirm that `supabase/.temp/project-ref` holds `tmglpalznmyonaynojyy` and that the MCP project is `pavio`. **STOP — ask Dominic** if any command, link or MCP target points at another project (including `pavio-prod`)
    - Write the migration exactly as in the design's Data Models: the table, the case-sensitive `document_name` check, the unique `(user_id, document_name, document_version)` constraint, `on delete cascade` to `auth.users`, the `user_id` index, RLS, revoke all from `anon` and `authenticated`, grant `select, insert` to `authenticated`, and the two own-row policies. Apply it through the Migration_Workflow with the name `create_terms_acceptances`
    - Add `supabase/tests/17_terms_acceptances.test.sql` (`begin; select plan(n); … select * from finish(); rollback;`, with users simulated as in `00_canary.test.sql`). Prove: RLS on and the policies exist; a user reads and inserts only their own rows; a user cannot read or insert another login's rows; `anon` cannot read or write; update and delete are denied; a duplicate row is rejected; `Terms` and `TERMS` are rejected; the `user_id` index exists; `accepted_at` defaults to `now()`; deleting the `auth.users` row removes the login's rows
    - In the same commit, update the exact table `set_eq` in `supabase/tests/01_schema.test.sql` from 25 to 26 tables by adding `terms_acceptances`, and adjust `plan(73)` only if the assertion count changes. It stays an exact-set equality; loosen no assertion
    - Run `supabase test db --linked supabase/tests/01_schema.test.sql supabase/tests/17_terms_acceptances.test.sql`. Run MCP `get_advisors` for security and performance: security must show exactly the Advisor_Baseline (6 `anon` and 27 `authenticated` function warnings plus leaked password protection) and nothing new. Regenerate the types
    - Commits: `db(onboarding): add terms_acceptances table with rls and pgtap tests` (migration, `17_terms_acceptances.test.sql`, the `01_schema.test.sql` edit); `chore(onboarding): regenerate supabase types for terms_acceptances`
    - In the DEVLOG entry, note the edit to `01_schema.test.sql` (25 → 26 tables, still an exact set) for the pull request
    - Close-out
    - _Requirements: 4.11, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 7.12, 7.13, 7.14, 7.15, 14.7, 14.8_

  - [~] 8.2 Add the shared onboarding Zod schema
    - Add `src/features/onboarding/schema.ts`: handle `^[a-z][a-z0-9_]{2,29}$`; display name trimmed to 1 to 80 characters; language `en` or `sw`; dot colour from the `Database` enum `dot_colour`; terms `z.literal(true)`. No date of birth
    - Add `src/features/onboarding/schema.test.ts`: the handle boundaries (3 and 30 characters accepted, 2 and 31 rejected, a leading digit, an uppercase letter and a hyphen rejected); display names that are blank or only spaces are rejected, and 80 characters after trimming is accepted; terms `false` is rejected
    - Commits: `feat(profiles): add shared onboarding schema`; `test(profiles): unit test onboarding schema boundaries`
    - Close-out
    - _Requirements: 6.4, 6.5, 6.6, 6.7, 6.8_

  - [ ]* 8.3 Write the property test for handle validation
    - **Property 1: Handle validation agrees with the database regex**
    - **Validates: Requirements 6.7, 14.5**
    - Before writing, ask Dominic where the file goes. The design says `tests/property/handle.property.test.ts`, which is the property suite and is never run as a check. Req 14.5 says the Unit_Suite, which would mean `src/features/onboarding/handle.property.test.ts`. It is a pure fast-check test with no database, so it is fast in either place
    - Generate arbitrary strings plus strings built from the handle alphabet, and assert that the schema accepts a string exactly when the regex matches it
    - Commit: `test(profiles): property test handle schema matches database regex`
    - _Requirements: 6.7, 14.5_

  - [~] 8.4 Add the Error_Map
    - Add `src/lib/supabase/errors.ts`, which returns `{ kind: "field" | "redirectHome" | "generic", key?: StringKey }`. It maps `PT422`/`profile.handle_reserved` and `23505` on `profiles_handle_uq` to `onboarding.handleTaken`, `23505` on `profiles_owner_user_uq` to `redirectHome`, `23514` on `profiles_handle_format` to `onboarding.handleInvalid`, and anything else to `error.generic`. Never return database text
    - Commit: `feat(profiles): add database error map for onboarding`
    - Close-out
    - _Requirements: 6.12, 6.13, 6.14, 6.15, 6.16_

  - [ ]* 8.5 Write unit tests for the Error_Map
    - One case for each row of the design's Error_Map table, plus an unknown code and a message holding database text, which must map to `error.generic`
    - Commit: `test(profiles): unit test onboarding error map`
    - _Requirements: 6.12, 6.13, 6.14, 6.15, 6.16_

  - [~] 8.6 Build the onboarding flow and route by onboarding state
    - Add `src/features/onboarding/queries.ts` with `getOnboardingState()`, which returns `needsProfile`, `needsTerms` or `onboarded`. It reads `my_profiles()` and the user's own `terms_acceptances` rows for `legal.termsVersion` and `legal.privacyVersion`
    - Add `src/features/onboarding/actions.ts`. `createProfile` validates with the shared schema and rejects an unticked box on the server. It upserts both acceptance rows with `ignoreDuplicates` and stops with the generic error if that step fails. It then inserts the `profiles` row with `type: 'person'` and the granted columns `handle, display_name, preferred_language, dot_colour`, maps errors through the Error_Map, and redirects to `/home` or the validated `next` path. `acceptTermsOnly` inserts only the missing rows. No new database function
    - Add `src/app/(app)/layout.tsx` holding only the gate for now: signed-in users who are not Onboarded_Users go to `/onboarding` from any other `(app)` route. Add `src/app/(app)/onboarding/page.tsx`: the full form (handle, display name, language pre-selected to the current Interface_Language, dot colour pre-selected to `terracotta`, an unticked Terms_Checkbox with links to `/terms` and `/privacy`, and a create button disabled until the box is ticked) or the terms-only step, plus the language switcher. An Onboarded_User who opens `/onboarding` is redirected to `/home`. Add the shadcn `checkbox` component and any radio control the form uses
    - Update `src/app/auth/callback/route.ts` to route by `getOnboardingState()`: users who are not onboarded go to `/onboarding`, onboarded users go to `next` or `/home`
    - Commits: `feat(profiles): add onboarding state query`; `feat(profiles): add create profile and accept terms actions`; `feat(profiles): add onboarding page with terms only step`; `feat(auth): route auth callback by onboarding state`
    - Close-out
    - _Requirements: 5.8, 5.9, 5.14, 6.1, 6.2, 6.3, 6.4, 6.6, 6.9, 6.10, 6.11, 6.12, 6.13, 6.14, 6.15, 6.17, 6.18, 6.19, 6.20, 6.21, 6.22, 6.23, 6.24, 12.6, 12.7, 12.9_

- [ ] 9. Acting as
  - [~] 9.1 Add the Acting_As_Helper and the signed-in language
    - Add `src/features/acting-as/helper.ts` with `ACTING_COOKIE`, the `Managed` type, the pure `pickActingProfile(managed, cookieValue)` from the design, and the server-only `getActingContext()`, which reads `my_profiles()` through the Server_Client and the Acting_Cookie
    - Extend `getInterfaceLanguage()`: when signed in with a Person_Profile, return `parseLanguage` of the person profile's `preferred_language` from `my_profiles()`, even while acting as a business
    - Extend the language switch action: when signed in, update `profiles.preferred_language` only on the Person_Profile id from `my_profiles()` (role `person`), never on a business. When signed out, keep writing the cookie
    - Commits: `feat(profiles): add acting as helper reading my_profiles`; `feat(i18n): store signed in language on the person profile`
    - Close-out
    - _Requirements: 3.11, 3.12, 3.16, 3.17, 9.1, 9.2, 9.3, 9.4, 9.5_

  - [~] 9.2 Write unit tests for `pickActingProfile`
    - Add `src/features/acting-as/helper.test.ts`: with a forged id, a malformed value (`"not-a-uuid"`, `""`) and a missing cookie, it returns the person profile; with a valid business id, it returns that business
    - Commit: `test(profiles): unit test acting as falls back to the person profile`
    - Close-out
    - _Requirements: 14.3_

  - [ ]* 9.3 Write the property test for the acting profile
    - **Property 2: The acting profile is always one the user manages**
    - **Validates: Requirements 9.2, 9.3, 9.4, 14.3, 14.4**
    - Ask Dominic about the location, as in task 8.3. The design says `tests/property/acting-as.property.test.ts`; Req 14.4 says the Unit_Suite
    - Generate managed lists that include one person profile, and cookie values that are member ids, random uuids, arbitrary strings or `undefined`. Assert that the result is always a member, and is the person profile whenever the cookie value is not a member id
    - Commit: `test(profiles): property test acting profile is always managed`
    - _Requirements: 9.2, 9.3, 9.4, 14.3, 14.4_

  - [~] 9.4 Add the switch action, the Profile_Switcher and Acting_Cookie deletion on sign out
    - Add `src/features/acting-as/actions.ts` `switchActingProfile(profileId)`. It validates the id with Zod (uuid) and checks it against `my_profiles()`. If the id is present, it writes the Acting_Cookie (`httpOnly`, `secure` in production, `sameSite: "lax"`, `path: "/"`). If not, it leaves the cookie unchanged and returns a typed failure with `t("error.generic", lang)`
    - Add `src/components/profile-switcher.tsx`, which lists each Managed_Profile with display name, handle and type and marks the acting one. With one Managed_Profile it shows that profile with no chooser. Use a native `<details>` or a popover where it fits; add a shadcn component only if the screen needs it
    - Update `src/app/auth/sign-out/route.ts` to delete the Acting_Cookie
    - Commits: `feat(profiles): add validated switch acting profile action`; `feat(profiles): add profile switcher`; `feat(auth): delete acting cookie on sign out`
    - Close-out
    - _Requirements: 5.12, 9.6, 9.7, 9.8, 9.9, 9.10, 12.6, 12.7, 12.10_

- [~] 10. Checkpoint: ensure all tests pass
  - Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e`; ensure all tests pass, and ask the user if questions arise

- [ ] 11. App shell, landing page and error pages
  - [~] 11.1 Build the App_Shell and the home screen
    - Extend `src/app/(app)/layout.tsx`. The header shows the Acting_Profile's display name and handle, the Profile_Switcher, the language switcher, the theme toggle and a sign out form (`POST /auth/sign-out`). Add navigation placeholders for edit, circles, notifications and search, each marked "coming later" and not linked to any route
    - Add `src/app/(app)/home/page.tsx`, which shows only which profile the user is acting as
    - Send `Cache-Control: private, no-store` on every `(app)` response; set it in `proxy.ts` for `(app)` paths, because layouts cannot set response headers
    - Commits: `feat(kiro): add app shell header and navigation placeholders`; `feat(kiro): add home screen showing the acting profile`; `feat(pwa): send no-store on signed in responses`
    - Close-out
    - _Requirements: 3.9, 10.3, 10.4, 10.5, 11.6, 11.10_

  - [~] 11.2 Build the Landing_Page at `/`
    - Replace `src/app/(public)/page.tsx`: the primary logo file, the tagline through `t()`, a sign in button, the language switcher and the theme toggle. For a signed-in user, call `getOnboardingState()`: onboarded users are redirected to `/home`, users who are not onboarded to `/onboarding`. This also covers the "button to home" case of Req 10.2. Add `src/app/(public)/layout.tsx` for the public chrome
    - Commit: `feat(kiro): add landing page with sign in and language switcher`
    - Close-out
    - _Requirements: 3.2, 3.9, 5.15, 10.1, 10.2_

  - [~] 11.3 Add the shared not found page and the friendly error page
    - Add `src/app/not-found.tsx` (status 404, translated, the one shared response for "missing" and "not allowed") and `src/app/error.tsx` (translated, a link back to `/`, no error detail)
    - Commit: `feat(kiro): add shared not found and friendly error pages`
    - Close-out
    - _Requirements: 10.10, 10.11, 10.12_

- [~] 12. Add the draft Legal_Pages
  - Add `src/app/(public)/terms/page.tsx` and `src/app/(public)/privacy/page.tsx`, with every string through `t()` in English and Swahili. Each page has a visible draft notice at the top, the clearly marked Operator_Placeholder for the operator name and address, the minimum age of 18 and the contact `support@pavio.world`. The version shown comes from `legal.termsVersion` and `legal.privacyVersion`
  - Commit: `feat(kiro): add draft terms and privacy pages in english and swahili`
  - Close-out
  - _Requirements: 5.15, 10.6, 10.7, 10.8, 10.9_

- [ ] 13. PWA
  - [~] 13.1 Add the manifest, icons, iPhone meta, robots and sitemap
    - Add `src/app/manifest.ts`: name from Site_Config, `start_url: "/"`, `display: "standalone"`, theme and background colours from the tokens, and the 192 and 512 icons copied from `branding/pavio-favicons-light/` into `public/icons/`
    - Copy `apple-touch-icon.png` and the favicon. Set `appleWebApp` metadata in the root layout
    - Add `src/app/robots.ts` and `src/app/sitemap.ts` covering only public routes
    - Commits: `chore(pwa): copy pwa icons and favicon into public`; `feat(pwa): add web app manifest and iphone home screen metadata`; `feat(pwa): add robots and sitemap`
    - Close-out
    - _Requirements: 11.1, 11.2, 11.3_

  - [~] 13.2 Finish the service worker caching rules and the Offline_Page
    - Add `src/app/(public)/offline/page.tsx` (translated)
    - In `src/app/sw.ts`, precache only the static build assets, the brand and icon files, the fonts and `/offline`. Do not cache navigations at run time. Add explicit `NetworkOnly` rules for `/api/*`, the `(app)` routes, `/auth/*`, `/sign-in`, `/onboarding`, the Supabase URL, and any URL with `?token=` or `/object/sign/`. Add a document fallback to `/offline`
    - Commits: `feat(pwa): add offline page`; `feat(pwa): precache static assets only and keep signed in traffic network only`
    - Close-out
    - _Requirements: 11.5, 11.6, 11.7, 11.8, 11.9, 11.10_

- [ ] 14. Reserved handles for the settled routes
  - [~] 14.1 Add the `reserve_app_route_handles` migration, the exact word set and the per-word pgTAP checks
    - Every top-level route and `public/` entry now exists. Confirm the list against the real tree and decision 008
    - Confirm the target is `pavio` (ref `tmglpalznmyonaynojyy`). **STOP — ask Dominic** if anything points at another project
    - Write and apply, through the Migration_Workflow, a new migration named `reserve_app_route_handles` that inserts `onboarding, offline, home, manifest, robots, sitemap, icons, favicon, brand`, plus `serwist` only if task 2.3 chose `@serwist/turbopack`. Edit no applied migration
    - In the same commit, update the exact reserved word `set_eq` in `supabase/tests/01_schema.test.sql` from 21 to 30 words (31 with `serwist`) and its description. It stays an exact-set equality; loosen no assertion. In `supabase/tests/17_terms_acceptances.test.sql`, add one `throws_ok` per new word, proving that a profile insert with that handle fails with `PT422` and `profile.handle_reserved`. Update both `plan()` counts
    - Run `supabase test db --linked supabase/tests/01_schema.test.sql supabase/tests/17_terms_acceptances.test.sql`, check the advisors against the Advisor_Baseline, and regenerate the types (commit only on a diff)
    - Commit: `db(profiles): reserve app route handles` (migration and both test edits)
    - In the DEVLOG entry, note the `01_schema.test.sql` edit (21 → 30 or 31 words, still an exact set) as a pull request item
    - Close-out
    - _Requirements: 4.11, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [~] 14.2 Write the route coverage test
    - **Property 3: Every top-level route or public name that passes the handle format is reserved**
    - **Validates: Requirements 8.1, 8.2**
    - Add `src/lib/supabase/reserved-handles.test.ts` (unit project, no database), following the design's "Route coverage check". It parses every `insert into public.reserved_handles (word) values …;` in `supabase/migrations/*.sql`. It asserts that no migration deletes, updates or truncates `reserved_handles`. It reads the top-level entries of `src/app`: descend into `(group)` folders; skip dynamic, private, parallel and intercepting folders, dotfiles, test files and non-route files; use the file stem for other files. It reads the top-level entries of `public/` with extensions stripped. Each name matching `^[a-z][a-z0-9_]{2,29}$` must be reserved, and the failure lists every missing name. Sanity checks: the discovered names include `auth` and `onboarding`, and the reserved set includes `api`
    - Commit: `test(profiles): check every top level route name is a reserved handle`
    - Close-out
    - _Requirements: 8.1, 8.2_

- [ ] 15. Security headers and the CSP nonce
  - [~] 15.1 Add the CSP builder and the static security headers
    - Add `src/lib/security/headers.ts` with `buildCsp(nonce, { dev })` and `securityHeaders()`, exactly as in the design. `script-src` is `'self' 'nonce-…' 'strict-dynamic'`, with `'unsafe-eval'` added in development only. `style-src` uses the nonce, with `'unsafe-inline'` added in development only. `img-src` and `connect-src` include the Supabase URL and its `wss://` form. Also set `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` and `upgrade-insecure-requests`. The static headers are HSTS, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff` and `Permissions-Policy`
    - Add `src/lib/security/headers.test.ts`. The production CSP has no `'unsafe-inline'` or `'unsafe-eval'` in `script-src`, contains the given nonce, and contains `frame-ancestors 'none'`, `object-src 'none'` and `base-uri 'self'`. Each static header is present
    - Commits: `feat(security): add csp builder and static security headers`; `test(security): unit test csp has no unsafe inline in production`
    - Close-out
    - _Requirements: 12.1, 12.2, 12.3, 12.12_

  - [~] 15.2 Generate the nonce in the proxy and render dynamically
    - In `src/proxy.ts`, for each matched request, generate `Buffer.from(crypto.randomUUID()).toString("base64")`, set the `x-nonce` request header, and write the CSP and static headers on the response, including redirects. Add the static headers in `next.config.ts` `headers()` too, so asset responses carry them
    - Confirm that the theme script and every Next.js inline script carry the nonce, and that the landing and legal pages render dynamically (they read `headers()`, or call `await connection()`). Confirm that `npm run build` reports them as dynamic
    - Confirm that only the three allowed `NEXT_PUBLIC_` variables are used (search with grep), and that only the four essential cookies are set
    - Add to `src/proxy.test.ts`: two requests get different nonces, and the nonce appears in the response CSP
    - Commits: `feat(security): add per request csp nonce in proxy`; `test(security): unit test nonce is fresh per request`
    - Close-out
    - _Requirements: 2.21, 12.1, 12.3, 12.5, 12.10, 12.11, 12.13, 12.14_

- [ ] 16. End to end tests
  - [~] 16.1 Add the landing, auth gate and sign in e2e tests
    - Add `tests/e2e/landing.spec.ts`: `/` loads in English, and after switching to Swahili it shows the Swahili tagline with `<html lang="sw">`
    - Add `tests/e2e/auth-gate.spec.ts`: a signed-out visit to `/home` ends at `/sign-in?next=%2Fhome`
    - Add `tests/e2e/sign-in.spec.ts`: the email field and the send button render
    - Commit: `test(kiro): e2e tests for landing languages, auth gate and sign in page`
    - Close-out (also run `npm run test:e2e`)
    - _Requirements: 14.9, 14.10, 14.11_

  - [~] 16.2 Extend the service worker cache test
    - Extend `tests/e2e/sw-cache.spec.ts`: after the worker is active, visit `/home`, `/sign-in` and `/onboarding`, then assert through `caches.keys()` and `cache.keys()` that no `(app)`, `/auth`, `/sign-in` or `/onboarding` response is in any cache
    - Commit: `test(pwa): e2e test that signed in routes are never cached`
    - Close-out (also run `npm run test:e2e`)
    - _Requirements: 11.6, 11.10, 14.12_

  - [ ]* 16.3 Write the full magic link e2e flow with a seeded demo login
    - Use a demo login from `supabase/seed/` and obtain the sign in link through a server-side test helper that reads secrets only from the environment. Expose no secret, token or link in the test code, the logs or the Playwright report (turn off traces and screenshots for this test). Do not use the Admin_Client from app code
    - Commit: `test(auth): e2e magic link sign in with a seeded demo login`
    - _Requirements: 14.13_

- [~] 17. Checkpoint: ensure all tests pass
  - Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e` and `supabase test db --linked supabase/tests/01_schema.test.sql supabase/tests/17_terms_acceptances.test.sql`, and check the advisors against the Advisor_Baseline; ensure all tests pass, and ask the user if questions arise. Do not run the property suite

- [ ] 18. Documents
  - [~] 18.1 Update the project documents
    - `AGENTS.md`: the commands table lists `dev`, `build`, `start`, `lint`, `test` and `test:e2e`, and the "not scaffolded yet" sentence is removed
    - `docs/ARCHITECTURE.md` current state: the app, the three clients, `proxy.ts` session refresh and gate, acting as, and the service worker rules
    - `docs/DATABASE.md`: `terms_acceptances` (columns, constraints, policies) and the new reserved words
    - `docs/SECURITY.md`: the four cookies and their attributes, the CSP and headers, `AUTH_GOOGLE_ENABLED`, and the magic link expiry and rate limits Dominic reported in task 7.1
    - `docs/DEPLOYMENT.md`: the Vercel environment variable list including `AUTH_GOOGLE_ENABLED` and excluding `SUPABASE_DB_URL`, the Supabase redirect URLs, and Resend
    - `docs/LEGAL.md`: a pre-launch item that a second native Swahili speaker checks every Swahili string, and the `terms_acceptances` record for checklist item 4
    - `PROGRESS.md`: the current state of spec 01
    - Commits, one per file: `docs(kiro): update agents commands for the scaffolded app`; `docs(kiro): describe the app foundation in architecture`; `docs(kiro): document terms_acceptances and new reserved handles`; `docs(kiro): document cookies, csp and auth settings in security`; `docs(kiro): add vercel env and auth setup to deployment`; `docs(kiro): add second swahili speaker check to legal checklist`
    - Close-out
    - _Requirements: 3.19, 5.17, 15.1, 15.2, 15.3, 15.4, 15.5_

  - [~] 18.2 Write the remaining decision records
    - `docs/decisions/005-csp-nonce.md`: the per-request nonce, no `'unsafe-inline'` for scripts, and the accepted loss of static rendering for the landing and legal pages
    - `docs/decisions/006-session-handling.md`: `@supabase/ssr` with `proxy.ts` and `getClaims()`, the asset guard, and the Acting_Cookie validated against `my_profiles()` with no database column
    - Re-read 007 and 008 and update them only if a later task changed the outcome
    - Commits: `docs(security): record csp nonce decision`; `docs(auth): record session handling decision`
    - Close-out
    - _Requirements: 15.6, 15.7, 15.8_

- [~] 19. STOP — ask Dominic: connect Vercel and set the environment variables (no production deploy)
  - Steps for Dominic:
    1. In Vercel, import the GitHub repository `pavio` into a new project, framework Next.js. If decision 008 chose webpack, confirm that the build command is `npm run build`.
    2. Under Settings → Environment Variables, add the variables listed in `docs/SECURITY.md` and `docs/DEPLOYMENT.md` for Preview (and Development if he wants): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `SUPABASE_SECRET_KEY` and `AUTH_GOOGLE_ENABLED`. Do not add `SUPABASE_DB_URL`. He types the values himself.
    3. Do not promote anything to Production and do not attach `pavio.world` yet. A Preview build of the branch is enough.
    4. Tell the agent whether the Preview build passed, without sharing any value.
  - The agent deploys nothing. No commit
  - _Requirements: 13.4, 13.5, 13.6, 13.7_

- [~] 20. STOP — ask Dominic: review the Swahili strings
  - Generate a two-column table (key, English, Swahili) of every key in `src/config/strings/en.ts` and `sw.ts`, and show it to Dominic
  - Steps for Dominic:
    1. Read every row.
    2. List the corrections as key and new Swahili text.
    3. Confirm when the list is final.
  - Apply his corrections to `sw.ts` only, run `npm test`, and commit as `fix(i18n): apply swahili review corrections`. Keep the final table for the pull request
  - Close-out
  - _Requirements: 3.15, 3.18_

- [ ] 21. Reviews (last, just before the pull request)
  - [~] 21.1 Run the privacy-reviewer
    - Scope: sign in, the three clients, the cookies, `proxy.ts`, acting as, `terms_acceptances` (migration, policies, pgTAP) and the reserved handles migration
    - Save the report to `docs/reviews/01-privacy-review.md`; commit as `docs(kiro): add spec 01 privacy review`
    - _Requirements: 16.1_

  - [~] 21.2 Run the security-reviewer
    - Scope: the whole app, including the CSP nonce policy and headers, the return path check, Zod validation at every action and route, error logging, the `server-only` admin guard and the service worker caching rules
    - Save the report to `docs/reviews/01-security-review.md`; commit as `docs(kiro): add spec 01 security review`
    - _Requirements: 16.2_

  - [~] 21.3 Run the design-reviewer
    - Start `npm run dev` (or `npm run start` after a build) as a background process. Screenshot the landing page, the sign in page, the onboarding flow and the app shell, in light and dark mode, at 360 px and 1440 px wide. Stop the process afterwards
    - Save the report and screenshots under `docs/reviews/01-design-review.md` (screenshots in `docs/reviews/01-design/`); commit as `docs(kiro): add spec 01 design review`
    - _Requirements: 2.16, 2.17, 2.18, 2.19, 16.3_

  - [~] 21.4 Fix every Critical and High finding and re-run only the reviewer that reported it
    - Fix each finding in its own atomic commit (`fix(<scope>): …`) with its test. Then re-run only the reviewer that reported the finding, and append its result to that review file
    - Close-out
    - _Requirements: 16.4, 16.8_

- [ ] 22. Pull request
  - [~] 22.1 Push and open the pull request
    - Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e`, the two touched pgTAP files and the advisors one last time
    - Push `spec/01-app-foundation`. Open a pull request into `main` titled `Spec 01: App foundation`, with the git.md headings Summary, Spec, Tasks completed, Database changes, Tests, Reviews and Notes
    - Include under **Database changes**: both migrations, the policies, the `01_schema.test.sql` edits (25 → 26 tables, 21 → 30 or 31 reserved words, both still exact sets), and the advisor results (baseline, nothing new)
    - Include under **Tests**: every suite and its result, and a note that the property suite was not run, by rule
    - Include under **Reviews**: the three reports
    - Include under **Notes**: decisions 005 to 008, the deferred type generation now done, and the full Swahili string table from task 20
    - _Requirements: 3.15, 16.5, 16.6_

  - [~] 22.2 STOP — ask Dominic: review and merge the pull request
    - Steps for Dominic:
      1. Review the pull request, including the Swahili table.
      2. Merge with a merge commit (not squash).
      3. Delete the branch.
    - The agent does not merge. After Dominic confirms the merge, update the local `main`, then add the DEVLOG and PROGRESS entries on the next spec's branch
    - _Requirements: 3.18, 16.7_

## Notes

- **Close-out for every task:**
  1. Run `npm run typecheck` and `npm test`, plus `npm run lint` and `npm run build` from task 2.2 on, and `npm run test:e2e` when the task touches routes or the service worker. Every check must pass.
  2. Database tasks also run the pgTAP files they touched and check the advisors against the Advisor_Baseline (6 `anon` and 27 `authenticated` function warnings plus leaked password protection, nothing new).
  3. Add the DEVLOG.md entry (the build diary hook may add it; check it) and update PROGRESS.md with the current task, what changed, blockers and the next step. Commit both as `docs(kiro): log spec 01 task <n>`.
  4. Make the task's named commits, staging each path explicitly and checking `git status` and `git diff --staged` first.
  5. Push `spec/01-app-foundation`.
  Never commit to `main`, never force push or amend pushed commits, and never commit `.env` files.
- **Migration_Workflow** (supabase.md):
  1. `supabase migration new <name>`.
  2. Apply to `pavio` (ref `tmglpalznmyonaynojyy`) with MCP `apply_migration`, never to any other project; stop and ask Dominic if any target differs.
  3. `supabase migration fetch --yes`.
  4. MCP `get_advisors` for security and performance.
  5. `supabase gen types typescript --linked > src/lib/supabase/types.ts`.
  Never edit an applied migration. No `drop`, `truncate`, unscoped `delete` or `db reset`.
- **Property suite:** never run `npm run test:property` in this spec (Req 14.15). Task 3.1 proves Req 1.15 with `vitest list` instead.
- **Commit scopes:** use the git.md scopes where they fit (`profiles`, `i18n`, `pwa`, `kiro`). For areas git.md does not list, use the area name: `auth` for sign in and session, `security` for headers and CSP, `onboarding` for the new table. Never combine unrelated changes in one commit.
- **Points to confirm with Dominic when the task starts** (the documents disagree):
  - Tasks 8.3 and 9.3: where the fast-check files go. The design says `tests/property/`; Req 14.4 and 14.5 say the Unit_Suite.
  - Task 7.4: whether the magic link is sent by a server action or a client component. The design names both.
  - Task 3.1: the design writes `test:property` as `--project property`, but Dominic's rule and Req 1.6 keep the script unchanged. The plan keeps it unchanged, which still selects the same files.
- Tasks marked with `*` are optional tests and can be skipped for a faster MVP. All other test sub-tasks are required.
- Tasks run in order, one at a time, because they share one hosted database, one branch, DEVLOG.md and PROGRESS.md.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2"] },
    { "id": 4, "tasks": ["2.3"] },
    { "id": 5, "tasks": ["3.1"] },
    { "id": 6, "tasks": ["3.2"] },
    { "id": 7, "tasks": ["3.3"] },
    { "id": 8, "tasks": ["4.1"] },
    { "id": 9, "tasks": ["4.2"] },
    { "id": 10, "tasks": ["4.3"] },
    { "id": 11, "tasks": ["5.1"] },
    { "id": 12, "tasks": ["5.2"] },
    { "id": 13, "tasks": ["6.1"] },
    { "id": 14, "tasks": ["6.2"] },
    { "id": 15, "tasks": ["7.1"] },
    { "id": 16, "tasks": ["7.2"] },
    { "id": 17, "tasks": ["7.3"] },
    { "id": 18, "tasks": ["7.4"] },
    { "id": 19, "tasks": ["7.5"] },
    { "id": 20, "tasks": ["7.6"] },
    { "id": 21, "tasks": ["7.7"] },
    { "id": 22, "tasks": ["8.1"] },
    { "id": 23, "tasks": ["8.2"] },
    { "id": 24, "tasks": ["8.3"] },
    { "id": 25, "tasks": ["8.4"] },
    { "id": 26, "tasks": ["8.5"] },
    { "id": 27, "tasks": ["8.6"] },
    { "id": 28, "tasks": ["9.1"] },
    { "id": 29, "tasks": ["9.2"] },
    { "id": 30, "tasks": ["9.3"] },
    { "id": 31, "tasks": ["9.4"] },
    { "id": 32, "tasks": ["10"] },
    { "id": 33, "tasks": ["11.1"] },
    { "id": 34, "tasks": ["11.2"] },
    { "id": 35, "tasks": ["11.3"] },
    { "id": 36, "tasks": ["12"] },
    { "id": 37, "tasks": ["13.1"] },
    { "id": 38, "tasks": ["13.2"] },
    { "id": 39, "tasks": ["14.1"] },
    { "id": 40, "tasks": ["14.2"] },
    { "id": 41, "tasks": ["15.1"] },
    { "id": 42, "tasks": ["15.2"] },
    { "id": 43, "tasks": ["16.1"] },
    { "id": 44, "tasks": ["16.2"] },
    { "id": 45, "tasks": ["16.3"] },
    { "id": 46, "tasks": ["17"] },
    { "id": 47, "tasks": ["18.1"] },
    { "id": 48, "tasks": ["18.2"] },
    { "id": 49, "tasks": ["19"] },
    { "id": 50, "tasks": ["20"] },
    { "id": 51, "tasks": ["21.1"] },
    { "id": 52, "tasks": ["21.2"] },
    { "id": 53, "tasks": ["21.3"] },
    { "id": 54, "tasks": ["21.4"] },
    { "id": 55, "tasks": ["22.1"] },
    { "id": 56, "tasks": ["22.2"] }
  ]
}
```
