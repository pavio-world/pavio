# Pavio: agent instructions

Pavio is "Your place in the world", built with Kiro for Kiroween 2026. Deadline: 4 December 2026, 2:00 pm Pacific. A complete, polished, working product beats breadth.

The rules live in `.kiro/steering/`. Read them. This file only says where things are, which commands exist, and what never to do.

## Start here

1. `PROGRESS.md`: where the work stands and what to do next.
2. `.kiro/steering/product.md` and `privacy.md`: what Pavio is, and the privacy rules that override convenience.
3. `docs/DATABASE.md`: the tables, functions and storage that already exist. Read it before writing data access code.
4. `docs/ARCHITECTURE.md` and `docs/CODE_STYLE.md`: how the app fits together and how code is written.
5. `docs/SECURITY.md` for secrets, sign in and environment variables. `docs/LEGAL.md` for the legal checklist. `docs/DEPLOYMENT.md` for launch.
6. The spec you are working on in `.kiro/specs/<spec>/`.
7. Also: `docs/decisions/` (technical decisions), `docs/future-features.md` (ideas not in any spec), `docs/kiro-prompts/` (prompts used with Kiro).

`DEVLOG.md` is a long build diary. Do not read it whole. Add to it and search it.

## Commands that exist today

| Purpose | Command |
|---|---|
| Run the app | `npm run dev` (development), `npm run start` (after a build) |
| Build | `npm run build` |
| Lint | `npm run lint` |
| Unit tests (Vitest, unit project) | `npm test` |
| End to end tests (Playwright, 360 px and 1440 px) | `npm run test:e2e` (set `E2E_PORT` to use a port other than 3000) |
| Type check | `npm run typecheck` |
| Database tests (pgTAP) | `supabase test db --linked` |
| New migration file | `supabase migration new <name>` |
| Apply a migration | Supabase MCP `apply_migration`, or `supabase db push --linked`, then `supabase migration fetch --yes` |
| Security and performance advisors | Supabase MCP `get_advisors`, or `supabase db advisors --linked` |
| Regenerate types | `supabase gen types typescript --linked > src/lib/supabase/types.ts` |
| Seed demo data | `npm run seed`, then `npm run seed:verify` |

Test notes:

- The property suite (`npm run test:property`) takes hours. Do not run it as a routine check. Run one matching file only if you change RLS policies, `can_view` or the relationship rules.
- Tests must roll back and leave no data. Never weaken or delete a failing test to make it pass.
- A full `supabase test db --linked` can fail on the pooler circuit breaker for files 10 to 16. Run those files in groups.

## Rules that are easy to miss

- Every write checks the profile being acted as (`acts_as`), never only `auth.uid()`.
- Read `SUPABASE_DB_URL` and other values from `.env.local` when a command needs them. Never edit that file or print its values.

## Skills

Load a skill only when the task needs it, one at a time.

- `modern-web-guidance`: before writing HTML, CSS or client JavaScript for dialogs, popovers, forms, view transitions, accessibility or performance. Prefer native browser features over packages.
- `emil-design-eng`: when polishing the look and feel of one screen (hover and press states, transitions). Keep motion light for mid range phones. Do not load the other animation skills unless Dominic asks.
- shadcn skill: after the app is scaffolded and `npx shadcn init` has run.

`design-system.md` and `privacy.md` win over any skill.

## Never touch

- `.env` and `.env.local` (editing). Only `.env.example` may be edited.
- A migration that has already been applied. Write a new one.
- The Supabase secret key outside `src/lib/supabase/admin.ts` and `supabase/seed/`.
- `pavio-prod`, unless Dominic explicitly asks.
- `supabase db reset --linked`, with no exception.
- Dropping tables, truncating or deleting data on a hosted project, unless Dominic explicitly asks.
- The schema through the Supabase dashboard.
- The `main` branch. Only Dominic merges.
- Pushed git history: no force push, rebase or amend.

## When a task is done

1. `npm run typecheck` is clean. Any database change has its pgTAP test passing, and the security advisor shows only the 6 `anon` and 28 `authenticated` function warnings and the leaked password warning, and nothing new.
2. `DEVLOG.md` has its entry (the build diary hook adds it).
3. `PROGRESS.md` is updated: current task, what changed, blockers, next step.
4. Atomic Conventional Commits as in `git.md`, staged by path, and the spec branch pushed.
5. If the spec is finished, run `privacy-reviewer` (data), `design-reviewer` (UI) and `security-reviewer` (app code), fix Critical and High findings, open the pull request and stop. Run `legal-reviewer` before public launch. Do not run reviewers after every task.

If two documents disagree, say so before writing code and ask which is right.
