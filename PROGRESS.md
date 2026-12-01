# Pavio: progress

Short, current state for a fresh session. The full history is in `DEVLOG.md`. Update this file at the end of every task and keep it under one page.

Last updated: 1 December 2026 (task 7.2)

## Where we are

- **Spec 00, database foundation:** tasks 1 to 46 are done on branch `spec/00-database-foundation`, except the optional property tests 35.2, 37.2, 37.3, 40.1, 40.2, 41.1, 41.2, 42.1 and 42.2 (so parent tasks 40, 41 and 42 stay unchecked). The `acts_as` and acting on writes properties (40.1, 40.2) have no property test. The pgTAP suite passes (17 files), `npm run typecheck` is clean, and every property has passed at 100 runs, but not in a single clean run: two timeouts (Properties 2 and 8) were re-run alone and passed. No rule violation was found. **Task 47 has not been run:** the privacy-reviewer agent review (47.1) and opening the pull request (47.2). No pull request exists yet.
- **Database:** 27 migrations applied to the hosted `pavio` project. Demo seed runs twice with identical results.
- **Spec 01, app foundation:** on branch `spec/01-app-foundation`. Tasks 1.1, 1.2, 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 5.1, 5.2, 6.1 and 6.2 are done (Pavio tokens are in `src/app/globals.css`, Inter and Bricolage Grotesque load through `next/font/google`, shadcn is initialised with only `button`, and `cn` lives in `src/lib/utils.ts`) (`react/no-danger` is an error; `npm run lint` covers `src`, `tests` and `supabase/seed`) (Playwright runs the e2e tests at phone 360 px and desktop 1440 px) (Vitest has `unit` and `property` projects; `npm test` runs the unit project; `src/config/site.ts` and `flags.ts` exist). The Next.js app is scaffolded and the repository is on TypeScript 5.9.3 because typescript-eslint does not support 7.0 (decision 007). The Serwist check chose `@serwist/turbopack` (decision 008): the worker is served from `/serwist/sw.js`, so `serwist` is a reserved top-level segment (task 14) and is excluded in the `proxy.ts` matcher and `isAssetPath` (task 6.2). Brand files are in `public/brand/` and `src/components/logo.tsx` swaps light and dark files with the `dark:` variant (`@custom-variant dark` added to `globals.css`). The theme cookie `pavio_theme`, the no-flash script (`src/features/theme/theme.ts`, one `eslint-disable-next-line react/no-danger` in the root layout) and `src/components/theme-toggle.tsx` exist; the toggle is not mounted on any screen yet and it takes a `lang` prop. Strings live in `src/config/strings/{en,sw}.ts` and are read through `t(key, lang)` from `src/lib/i18n`. The root layout is now dynamic because it reads cookies and headers. The language switcher (`src/components/language-switcher.tsx`, action in `src/features/i18n/actions.ts`) writes the `pavio_lang` cookie and the root layout sets `<html lang>`; it is not mounted on any screen yet and `zod` 4.6.7 is now a direct dependency. The three Supabase clients (`client.ts`, `server.ts`, `admin.ts` with `server-only`) and `columns.ts` exist; nothing imports `admin.ts`, and a client component importing it fails the build. The generated types had no diff. `@supabase/supabase-js` is still a devDependency although `admin.ts` imports it at runtime. `src/proxy.ts` refreshes the session with `getClaims()` and exports `isAssetPath`; the auth gate arrives in task 7.6. Task 7.1 is done: Dominic set the Site URL and both redirect URLs, confirmed Email is enabled and his `.env.local` values. Values he reported for `docs/SECURITY.md` in task 18.1: magic link (email OTP) expiry 3600 seconds, emails sent per hour 2 (the built in SMTP default, expected to rise once Resend is set up in task 7.2), OTP limit 360 per hour. Task 7.2 is done except step 4: Dominic verified `pavio.world` in Resend, set Resend as custom SMTP in Supabase (sender `hi@pavio.world`, name Pavio) and created `support@pavio.world` with Spaceship. Emails sent per hour is now 100 (was 2); record this in `docs/SECURITY.md` in task 18.1. Step 4 (send a test magic link from `/sign-in` and confirm it arrives from the Resend sender) is deferred until after task 7.4. Next is task 7.3.
- **App:** minimal scaffold only (root layout, placeholder home page). No UI yet.
- **Deadline:** 4 December 2026, 2:00 pm Pacific (1:00 am 5 December, Nairobi).

## Next

1. Run task 47.1 (privacy-reviewer agent), fix every Critical and High finding, then task 47.2: open the pull request and stop. Dominic reviews and merges.
2. After the merge, update local `main` and write the next spec (app foundation: Next.js, Supabase clients, auth, config, i18n, PWA shell) on its own branch.
3. Build in the scope order from `product.md`.
4. After the Next.js app is scaffolded, run `npx shadcn init`, map the `design-system.md` tokens into the theme, and add the shadcn skill. The shadcn MCP is already added. The `modern-web-guidance` and `emil-design-eng` skills are already in Kiro's catalogue, so nothing needs installing. See the Skills section in `AGENTS.md` for when to load them.

## Open items

- Property 8 in `tests/property/top8.property.test.ts` has thin timeout headroom at 100 runs. Raise its allowance in a later change. Not urgent.
- Supabase Auth "leaked password protection" is flagged by the advisor. Pavio has no passwords (magic link and Google), so this is likely safe to ignore. Dominic decides.
- If the Supabase MCP has no tools in a session, use the CLI: `supabase db advisors --linked`. It always shows the 6 `anon` and 27 `authenticated` function warnings plus leaked password protection. That is the expected baseline.
- Four tables have RLS on and no policies: `app_settings`, `relationships`, `reserved_handles`, `search_appearance_marks`. Checked against the live database: none has a grant to `anon` or `authenticated`, so they are closed to the API on purpose (decision 003). The Supabase MCP advisor lists them at INFO level; the CLI advisor does not. Have the privacy-reviewer confirm in task 47.1.
- A full `supabase test db --linked` can fail on the pooler circuit breaker for files 10 to 16. Run those files in groups.
- `pavio-prod` has not been created. Decide before deployment whether the demo runs on it or on `pavio`.

## Resume instruction

Read `AGENTS.md`, then this file, then the spec you are on. Work one task at a time. Update this file when you stop.
