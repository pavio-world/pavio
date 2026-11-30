# Pavio: code style

Short on purpose. Folder layout and naming are in `.kiro/steering/structure.md`. This file covers how code is written.

## TypeScript and React

- TypeScript strict. No `any`. Use the generated types in `src/lib/supabase/types.ts`.
- Server components by default. Add `"use client"` only for state, effects or browser APIs. Keep client JavaScript small.
- One feature per folder in `src/features/<feature>/` with its components, queries, actions and Zod schemas. Shared UI goes in `src/components/`.
- Imports in this order: framework and external packages, then project modules, then relative files.
- Never hard code the product name, tagline or colours. Use `src/config/site.ts` and the design tokens.
- Never hard code interface text. Use `t()` with a key in both `en.ts` and `sw.ts`.

## Data and validation

- Validate all input with Zod at the edge (server actions and route handlers), with the same schema on the client.
- Use the database functions in `docs/DATABASE.md` for relationships, content, vouches, search and visibility. Direct table access, as the signed in user, is for tables that have policies, such as `profiles` and `circles`.
- Never implement a visibility rule in TypeScript. Never use the Supabase secret key outside the two allowed places.

## Error handling

- Expected failures (bad input, not signed in, not allowed) return a typed result and show a translated message. Do not throw for them.
- Unexpected failures are caught at the route or action boundary, logged without personal data or secrets, and shown as a friendly generic message.
- Never show raw database errors to users.
- A private item and a missing item look the same to the viewer: both give "not found". Never confirm that something exists.

## Interface states

- Every list and screen has a loading state, an empty state with a clear next step, and an error state.
- Follow `design-system.md` for colour and contrast. Meet contrast and touch size on mid range phones.
- Use Next Image with Supabase image transforms.

## Patterns to avoid

- Fetching in client components when a server component can do it.
- Duplicating a table's shape by hand instead of using the generated types.
- Adding a dependency for something a few lines can do.
- Commenting what the code obviously does. Comment why.
