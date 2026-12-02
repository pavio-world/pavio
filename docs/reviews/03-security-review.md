# Spec 03 (view as): security review

Task 15.2. No `security-reviewer` agent exists, so the review was done directly by reading the code against `docs/SECURITY.md`. Scope: `src/app/(app)/view-as/`, the `viewer` query parameter, `src/features/view-as/` server code, caching headers (`src/proxy.ts`, `src/lib/pwa/network-only.ts`, `src/app/robots.ts`) and the `view_as.not_owner` Error_Map row.

**Result: no Critical, High, Medium or Low findings. No code changes were needed.**

## Checks

| Area | Check | Result |
|---|---|---|
| Route auth | `/view-as` is in `APP_ROUTES`; a signed out request redirects to `/sign-in?next=<path+query>` after `getClaims()` (not `getSession()`) | Pass |
| Open redirect | `next` is encoded on the way out and validated by `isSafeReturnPath` (rejects `//`, backslash, control chars, foreign origin) in sign-in, callback and actions | Pass |
| Owner identity | Owner comes from `getActingContext()`; the page never reads an owner id from the request. `view_as` checks `acts_as` in the database (`PT403 view_as.not_owner`) | Pass |
| `viewer` parameter | Accepts only a single string that parses as a uuid, is matched against the owner's own viewer options, and the matched option's id is passed on, not the raw string. Arrays, non uuids and unknown ids fall back to stranger with one notice. Value is not reflected into markup | Pass |
| Injection | Data access is `supabase.rpc` and `.in()` with typed values; no SQL or string built from input. No `dangerouslySetInnerHTML` | Pass |
| Caching | `private, no-store` is set for every `/view-as` response; the service worker treats it as network only; `robots.ts` disallows it; page is `noindex, nofollow`; not in the sitemap | Pass |
| Headers | CSP nonce and static security headers apply (the route is not an asset path) | Pass |
| Error_Map | `["PT403", "view_as.not_owner"]` matches the migration text (`20261126032421_create_page_items_and_view_as.sql:154`). `viewAsErrorKey` returns only string keys, never database text. `logDbError` logs the error without private data | Pass |
| Secrets | No use of the secret key or `admin.ts` in the route or feature code | Pass |
| No trace | No cookie, storage, notification or write in the route; `silence.test.ts` scans for this | Pass |

## Notes (not findings)

- `getDisplayNames` puts ids in the URL through `.in()`. This is already marked as a `shortcut` in code (limit about 150 uuids). Top 8 is capped at 8, so received vouches are the only way to approach the limit. A failure only degrades names to a placeholder.
- The sign-in redirect keeps the full query string, so a `viewer` uuid ends up in the sign-in URL. It is the owner's own chosen id, and it is only used after the owner signs in and is re-validated.

## Not checked

- No live run against the hosted app and no dynamic testing (header values were read from code, not from a response).

## Re-run after fix (task 15.4)
Scoped re-check. The diff from the previous report to HEAD under `src/` and `supabase/` is one Tailwind class (`dark:text-link-on-dark`) in `src/features/view-as/preview-banner.tsx` (commit 06542c1). It changes no query, route, header, input handling, policy, function or migration. Nothing new is introduced. No open Critical or High.
