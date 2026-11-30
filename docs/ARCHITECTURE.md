# Pavio: architecture

Stack, folders and working rules are in `.kiro/steering/tech.md` and `structure.md`. This file shows how the pieces fit and what you may depend on.

## Shape

There is no separate backend. The database is the backend and enforces privacy. Next.js renders pages and runs a few route handlers.

```
Browser (PWA, installable)
   |
   v
Next.js on Vercel
   |-- server components: public pages and signed in screens, read Supabase as the user
   |-- server actions: writes, call database functions as the user
   |-- route handlers: only AI, Last.fm, Open Graph images
   |
   v
Supabase
   |-- Postgres: tables, RLS, SQL functions (can_view, search, relationships)
   |-- Auth: magic link and Google
   |-- Storage: public-media, private-media
   |-- Realtime: stretch (chat)
```

## Request flows

- **Public page:** server component reads public data through the database functions. Signed out visitors see only public items.
- **Signed in page:** the client is created from the user's session, so RLS and `can_view` apply. "Acting as" selects which profile is performing the action.
- **AI theme:** route handler checks the daily and monthly limits in the database, calls the model, records usage, and returns a theme that is contrast checked before it is applied.
- **Visibility logic:** lives only in Postgres. Never re implement it in TypeScript.

## Approved libraries

The stack is in `tech.md`. Use it. Beyond it, these are already in the project: `pg`, `tsx`, `dotenv` and `fast-check`. Ask Dominic before adding anything else, and prefer no new dependency.

## Current state

Only the database layer exists, plus seed and tests. `src/` holds `src/lib/supabase/types.ts`. The app, clients, auth, config files and UI are still to be built.

## Decisions

Architecture decision records live in `docs/decisions/`. Add a new `NNN-title.md` for every meaningful technical choice.

- 001 Vouches in their own table
- 002 `can_view` as a core function with a wrapper
- 003 Relationships changed only through RPC
- 004 Minimum age is 18

## Kiro setup

Steering in `.kiro/steering/`, hooks in `.kiro/hooks/` (secret key guard, destructive database guard, type check on save, English and Swahili key parity, build diary, privacy tests on migration, on demand privacy audit), reviewer agents in `.kiro/agents/` (privacy, design, security, legal), specs in `.kiro/specs/`.
