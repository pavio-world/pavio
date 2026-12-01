# Security review: spec 02 connections and circles

**Reviewer:** self review by the implementing agent. The dedicated `security-reviewer` agent was not available, so this is not an independent review.
**Scope:** `git diff main...spec/02-connections-circles`: server actions (`relationships`, `circles`, `business`, `profiles`, `onboarding`), the new `(app)` pages and `/[handle]`, `src/proxy.ts`, `src/lib/pwa/network-only.ts`, `src/lib/supabase/errors.ts`. Checked against `docs/SECURITY.md`.
**Result:** no Critical or High findings. No code changes were needed. Two Low findings and three notes.
**Not run:** tests, property tests, dynamic probing. This was a read of the code.

## Checks

1. **Acting profile never comes from the browser.** Pass. Every action takes the acting id from `getActingContext()`, which reads `my_profiles()` and uses the `pavio_acting` cookie only as a hint that must match a managed profile (`pickActingProfile`). No action input, form field or URL carries an acting id. `createBusiness` and `updateBusiness` take the stored handle from `ctx.acting`, not from the form. `respond` and `removeRelationship` send only a relationship id; the database functions check `acts_as` on the right side.
2. **Zod at every action.** Pass. `sendRequest`, `respond`, `removeRelationship` and all six circle actions parse with schemas built on `uuidSchema` and length-limited strings (`run()` returns the generic message on a parse failure). Form actions (`createBusiness`, `updateBusiness`, `updatePerson`) parse `FormData` through `businessSchema` and `personSchema`, with the handle format, the dot colour enum and length limits. `saveLabel` uses a discriminated union, so a label is required only when `show` is true.
3. **Secret key.** Pass. Only `src/lib/supabase/admin.ts` references the secret key. No new file in the diff imports it. All new queries and writes use `createClient()` from the session.
4. **`next` redirect handling.** Pass. The diff adds no new `next` consumer. The proxy builds `?next=` with `encodeURIComponent(pathname + search)` from the request path. The existing consumers (`createProfile`, `acceptTermsOnly`, the auth callback, sign in) go through `isSafeReturnPath`, which rejects `//`, backslashes, control characters and any parsed origin change. `createBusiness` redirects to `/${d.handle}` where the handle passed `handleSchema` (`^[a-z][a-z0-9_]{2,29}$`).
5. **Caching.** Pass. `/connections`, `/circles`, `/business`, `/edit` are in `APP_ROUTES` (proxy sends `private, no-store` and redirects signed out requests), in `NETWORK_ONLY_PREFIXES` (service worker) and disallowed in `robots.ts`. A signed in response for `/[handle]` is `private, no-store` through `isProfilePath`. The circle detail page uses a static title, so a circle name never reaches `<title>`.
6. **Error text.** Pass. `mapDbError` returns string keys only and never database text. `logDbError` logs the scope and `error.code`, never `error.message`. `silence.test.ts` guards this for circle code. Actions return translated messages. Query failures throw and reach `error.tsx`, which shows no detail.
7. **CSRF and server action input.** Pass. Server actions are POST only, and Next.js rejects a request whose `Origin` differs from the host. `next.config.ts` sets no `serverActions.allowedOrigins`, so only the app's own origin is accepted. The acting cookie is `sameSite=lax` and `httpOnly`. Action arguments are treated as untrusted and parsed before use (check 2).
8. **IDOR on uuid params.** Pass. `/circles/[id]` validates the uuid, then `getCircle` filters on `owner_profile_id = acting`; a missing and a foreign circle both give `notFound()`. `renameCircle`, `saveLabel`, `deleteCircle` filter on the owner and return `circles.notFound` for an empty result, the same answer for missing and foreign rows. `getMembers`, `addMember` and `removeMember` rely on RLS and the member triggers (also confirmed in the privacy review). `/[handle]` normalises the handle and reads only public columns.

## Findings

### Low 1: circle member actions do not filter by owner in the query
`addMember` and `removeMember` (`src/features/circles/actions.ts`) rely on RLS alone. The result is correct today (a non owner changes nothing, and `removeMember` reports `circles.notFound` on an empty result). Defence in depth would add an owner check in the query. Not changed: it would duplicate the policy and the privacy review already accepted this.

### Low 2: signed out `/[handle]` responses carry no cache header
A signed out profile page is cacheable by default and contains only public data, so this is intended. If a shared cache ever sits in front of Vercel, check that it varies on the session cookie. No action.

## Notes
- `revalidatePath("/", "layout")` after every action invalidates more than needed. It is a performance matter, marked with a `shortcut` comment in code.
- `updateBusiness` writes `profiles` and `business_details` in two calls, not one transaction. A failure between them leaves a saved profile; the user can resubmit. Not a security issue.
- `create_business` limits a login to 10 businesses with a check that parallel calls could pass by a small margin (decision 010). It limits spam, not data exposure.
