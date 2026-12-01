# Prompt for Kiro: Spec 01, App Foundation

---

Create a feature spec named `01-app-foundation` for Pavio. Read every file in `.kiro/steering/`, then `AGENTS.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/CODE_STYLE.md`, `docs/LEGAL.md` and `docs/decisions/`. Then read the spec 00 requirements and design, because this spec builds on the database it created. `product.md` and `privacy.md` are the source of truth.

## Before you start

1. Confirm the spec 00 pull request is merged into `main` and that local `main` is up to date. If it is not merged, stop and tell me. Only one spec branch is open at a time (git.md).
2. Create the branch `spec/01-app-foundation` from `main`.

## What this spec is

The database is finished. This spec builds the empty but real application around it, so every later spec only adds features. It delivers a working, deployable shell: the Next.js app, the design system, translations, the Supabase connection, sign in, the acting as profile selector, and the PWA frame. It builds no profile pages, relationships, circles, search or content. Those are later specs.

Done means: I can run the app, sign in with a magic link (and Google once configured), create my person profile, see an app shell that switches between my profiles, change language and theme, install it as a PWA, and see it all pass the type check, tests and the security and privacy reviews.

## Scope

**1. Scaffold Next.js into this repo**

* Next.js App Router, React and TypeScript strict, added to the existing repo. Do not run a generator that overwrites `package.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore` or `.kiro`. Merge into them. The current `tsconfig.json` only includes tests and seed files; extend it for the app without breaking the property suite or the seed.
* Folder layout exactly as in structure.md (`src/app`, `src/features`, `src/components`, `src/lib`, `src/config`).
* Scripts: `dev`, `build`, `start`, `lint`, `typecheck`, `test` (Vitest unit tests next to the code), `test:e2e` (Playwright). Keep `test:property`, `seed` and `seed:verify` working.
* Use only the approved libraries (docs/ARCHITECTURE.md, tech.md). Before adding `@supabase/ssr`, check tech.md and privacy.md for a conflict and tell me. Ask before adding anything else.
* Use the `modern-web-guidance` skill before writing client side HTML, CSS or JavaScript. Prefer native browser features over packages.

**2. Design system**

* Tailwind with the tokens from `.kiro/steering/design-system.md`: brand blue and terracotta, the neutrals for light and dark mode, the semantic colours and the six dot colours, as CSS variables. Brand colours do not change between light and dark.
* Fonts self hosted through `next/font`: Dongle (wordmark only), Bricolage Grotesque (headings), Inter (body). Never a Google Fonts link tag.
* Run `npx shadcn init` (the shadcn MCP is connected; use it to search and add components). Map the Pavio tokens into the shadcn theme. Add only the components this spec uses. Rounded cards (12px) and pill buttons as in design-system.md.
* Copy the logo files from `branding/` to `public/brand/` as design-system.md describes. Use the logo files, never live text for the logo.
* Light and dark theme, following the system setting with a manual toggle. WCAG AA contrast, visible focus rings in brand blue, touch targets of at least 44px, mobile first.

**3. Configuration and translations**

* `src/config/site.ts` (name, tagline, domain, colours), `src/config/flags.ts` (`stories`, `groups`, `chat`, `activity`, `mode2006`, `aiThemes`, all off for now except what exists), `src/config/strings/en.ts` and `sw.ts` with flat quoted keys, and the `t()` helper. Both files always have identical keys (the i18n parity hook checks this).
* English and Swahili for every string in this spec. Use natural Swahili. List all Swahili strings in the pull request so I can review them.
* Language is stored on the profile (`preferred language`) once signed in, and in a cookie before sign in. A visible language switcher.

**4. Supabase connection**

* `src/lib/supabase/client.ts` (browser, publishable key), `server.ts` (server components, server actions and route handlers, built from the signed in user's session so RLS applies), and `admin.ts` (secret key, server only, with a `server-only` import guard, restricted as in privacy.md). Nothing else may import the secret key.
* Session refresh on every request through the mechanism the current Next.js version requires. Check the Next.js version and use the correct name for it.
* Types from `src/lib/supabase/types.ts`. Regenerate if needed.

**5. Sign in and the person profile**

* Magic link sign in with Supabase Auth, and Google sign in. A sign in page, an auth callback route, and sign out.
* Protect the signed in route group `(app)`. Signed out visitors are sent to sign in. The public group `(public)` is open.
* First sign in onboarding: read the spec 00 design to find how a person profile is created for a new login (the profile insert policy and triggers), and use exactly that path. Collect handle (validated against the database format check and the reserved handles list), display name, language and dot colour. Show database errors as friendly translated messages.
* Onboarding includes one unticked checkbox: "I am 18 or older and I accept the Terms and Privacy Policy" (decision 004). Sign up is blocked until it is ticked.
* Record the acceptance: add a migration for a `terms_acceptances` table (user, document name, document version, timestamp) with RLS and a pgTAP test, following supabase.md, and write it on onboarding. Do not collect a date of birth.
* Reserved handles: every top level route in this app (`sign-in`, `auth`, `api`, `settings`, `search`, `terms`, `privacy` and any others you create) must be in the reserved handles table. Check, and add the missing ones in a migration.

**6. Acting as**

* A server helper that returns the signed in user's profiles (from the database function `my_profiles`) and the profile currently acted as. Store the choice in a cookie, but always validate it on the server against `my_profiles`. Never trust the cookie alone.
* A profile switcher in the app shell. For now each user has one person profile and possibly business profiles; the business creation screen is a later spec, so the switcher just lists what exists (the demo accounts have businesses).

**7. App shell**

* Public landing page at `/` with the tagline, the sign in button and the language switcher.
* Signed in shell: header with the acting as profile and switcher, navigation placeholders for later features, language and theme controls, sign out. The home screen shows who you are acting as and nothing else.
* Terms and Privacy pages at `/terms` and `/privacy`. Mark the text clearly as a draft awaiting legal review. Do not invent the operator name or address: use the placeholder from docs/LEGAL.md. Do not write final legal text.
* Friendly not found and error pages. A private item and a missing item must look the same.

**8. PWA**

* Web app manifest with the brand icons from `branding/`, and a Serwist service worker. Installable on Android and iPhone.
* The service worker must never cache signed in pages, API responses or signed storage URLs. Privacy comes before offline support. An offline fallback page is enough.

**9. Security baseline** (docs/SECURITY.md)

* Security headers in `next.config`: Content Security Policy (allow only what the app needs, including the Supabase URL), HSTS, frame ancestors, Referrer Policy, X Content Type Options. No source maps in production. No `NEXT_PUBLIC_` variable other than the Supabase URL, publishable key and site URL.
* Validate all input with Zod on the server. Never use `dangerouslySetInnerHTML` on user content. Generic error messages to users.

## Things only I can do

Write exact, numbered steps for each of these, then stop and ask me. Never invent a credential and never print one.

* Create the Google OAuth client and enable the Google provider in Supabase Auth.
* Set the Supabase Auth site URL and redirect URLs for local development and `pavio.world`, and review the magic link expiry and Auth rate limits.
* Set up Resend as the Supabase SMTP provider and the `support@pavio.world` mailbox.
* Connect the repo to Vercel and set the environment variables from docs/SECURITY.md. Do not deploy to production on your own.

## Tests

* Vitest unit tests: the `t()` helper, key parity between English and Swahili, the acting as helper (including a forged cookie being rejected), handle validation, and the theme and language helpers. Extend the Vitest include pattern so `src/**/*.test.ts` runs, without changing how the property suite runs.
* pgTAP for the `terms_acceptances` migration (and any reserved handle migration): an unauthorised role cannot read or write another user's rows.
* Playwright smoke tests: landing page loads in both languages, an unauthenticated visit to an `(app)` route redirects to sign in, the sign in page renders, and the service worker does not cache an `(app)` route. A full magic link flow test is optional; use a seeded demo login only if it can be done without exposing secrets.
* Do not run the property suite. Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the pgTAP files you touched, and the advisors.

## Documents to update at the end

* `AGENTS.md`: add the new commands to the commands table.
* `PROGRESS.md`, `DEVLOG.md` (the build diary hook does this per task).
* `docs/ARCHITECTURE.md` current state, `docs/DATABASE.md` (terms_acceptances), `docs/SECURITY.md` and `docs/DEPLOYMENT.md` where they changed.
* `docs/decisions/005-...md` for any meaningful choice (for example the session handling approach, or the CSP approach).

## Reviews and pull request

Before the pull request, run `privacy-reviewer` (sign in, clients, cookies, acting as, the new table), `security-reviewer` (the whole app), and `design-reviewer` (screenshots of the landing page, sign in, onboarding and shell in light and dark, at a phone width and a desktop width). Fix every Critical and High finding. Follow git.md: atomic Conventional Commits staged by path, push the branch, open the pull request with the required headings, then stop. I review and merge.

## How I want the spec written

* Requirements in EARS format, grouped by the numbered areas above, each with acceptance criteria.
* Run Analyze Requirements and resolve ambiguities with me before the design. Raise at least these: the Next.js and tooling versions, `@supabase/ssr` versus another session approach, how the first profile is created, how the CSP handles Next.js inline scripts, and the Swahili review process.
* Design: how a request flows from the browser through the session refresh to the Supabase clients, the acting as cookie validation, the folder layout, the token mapping into shadcn, and the service worker caching rules. Include correctness properties only where they are real invariants (for example: the service worker never caches an authenticated response; the acting as helper never returns a profile the user does not manage).
* Tasks: small, ordered, each ending with passing checks. Order: branch and scaffold, tooling and config, design tokens and shadcn, translations, Supabase clients, auth, onboarding and the terms table, acting as, app shell, legal pages, PWA, security headers, tests, documents, reviews, pull request. Mark the tasks that need me.
* Follow the build diary and commit rules in structure.md and git.md.
