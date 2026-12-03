# 024: Post route `/p/<id>`, and `write` and `gallery` reserved
Date: 2 December 2026
Spec: 06-writing-gallery-status (Requirements 2, 13, 14)
## Context
A Post needs a public address. Pavio has no slugs, and single segment paths belong to profile handles. New top level routes must not collide with a handle (`profiles_handle_format` is `^[a-z][a-z0-9_]{2,29}$`).
## Decision
1. **A Post lives at `/p/<post id>`.** The id is a uuid, so no slug, title or handle appears in the address. A bad uuid, a missing id, a non writing id and a post whose author has no profile all give the same plain 404.
2. **`/p` is not reserved.** One letter fails the handle format, so it cannot collide with a handle.
3. **`write` and `gallery` are reserved** by a migration (`insert into public.reserved_handles`), applied before the routes exist, as in specs 02 and 05. The word lists in pgTAP files 01 and 17 and the test in `reserved-handles.test.ts` grow to 36 words.
4. **Route groups.** `/write`, `/write/[id]` and `/gallery` are in `(app)`. `/p/[id]` is in `(public)`.
5. **Caching.** `/write` and `/gallery` join `APP_ROUTES` in `proxy.ts` (signed out redirect, `no-store`). `/p/<id>` is not redirected but gets `private, no-store`, because the shared layout differs for a signed in visitor. `network-only.ts` gains `/write`, `/gallery` and `/p`. `robots.ts` disallows `/write` and `/gallery`. The Post page sets `robots: noindex, nofollow`.
6. **No `loading.tsx`** under `/p`, `/write/[id]` or `/gallery`, so `notFound()` answers 404 before streaming starts.
## Consequences
- A future route named `write` or `gallery` is already safe; any other new top level word needs its own reserved handle migration.
- Posts are not indexed by search engines in this spec. Indexing would be a new decision.
- Post links are not guessable, but they are public. Writing is always public (product rules).
