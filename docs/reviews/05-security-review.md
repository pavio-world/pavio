# Spec 05 (vouches and Top 8): security review
Task 18.2. No `security-reviewer` agent is available, so the review was done directly by reading the code on `spec/05-vouches-top8` against `main` and against `docs/SECURITY.md`. Scope: `src/app/(app)/vouches/` (`page.tsx`, `new/page.tsx`, `[id]/edit/page.tsx`), `src/features/vouches/` (`actions.ts`, `schema.ts`, `queries.ts`, `view-models.ts`, `vouch-form.tsx`, `vouch-button.tsx`, the list and card components), the vouch parts of `src/app/(public)/[handle]/page.tsx`, `src/proxy.ts`, `src/lib/pwa/network-only.ts`, `src/app/robots.ts`, `src/lib/supabase/errors.ts`, `src/lib/i18n/fill.ts`, and a search of the whole diff for secrets.

**Result: 0 Critical, 0 High, 1 Medium (carried over from Spec 04, not in this spec's code), 4 Low. No code changes were made for this review.**

## Checks
| Area | Check | Result |
|---|---|---|
| Server_Actions input | Every action parses its input with Zod before any other work and returns the generic message on failure: `createVouch` (`actions.ts:64`), `updateVouch` (`:82`), `deleteVouch` (`:133`), `saveTop8` (`:150`), `setVouchHidden` (`:195`). `saveTop8` takes `unknown` and uses a discriminated union on `op` (`schema.ts:42`) | Pass |
| UUID checks | `subjectId`, `vouchId`, `circleIds`, `outId`, `inId` all use `uuidSchema` (`schema.ts:28,34-49`). Circle ids must be unique and at least one for `circles`. The edit route also checks the id with a UUID regex before any read (`edit/page.tsx:15,20`) | Pass |
| Body | `normaliseBody` turns `\r\n` into `\n`, removes every other control character, trims, then counts code points, 1 to 500 (`schema.ts:10-16`). The same limit is a database check (`vouches_body_length`) | Pass |
| Audience | Discriminated union of `public`, `connections`, `circles`. Any other value, including `group`, fails. `circleIds` is stripped for non-circle audiences and is not sent to the RPC (`actions.ts:74,121`) | Pass |
| Top 8 list | `top8ListSchema` allows at most 8 unique uuids and is applied again to the computed list before `set_top8` (`actions.ts:184`). The database re-checks size, duplicates and authorship (`set_top8`) | Pass |
| Acting as | The acting profile comes from `getActingContext()` on the server, never from the form. Writes filter on `author_profile_id = acting` or `subject_profile_id = acting` (`actions.ts:107,141,203`), and the RPCs call `acts_as` | Pass |
| Other people's rows | `getVouchForEdit` filters to the author, and `item_audience` is `security definer` but ends in `where acts_as(owner)`, so the parallel call in the edit route (`edit/page.tsx:27`) returns nothing for a non-author. Another author's vouch reads as 404 | Pass |
| Open redirect | No redirect target comes from a parameter. `to` is passed through `normaliseHandle` (`^[a-z][a-z0-9_]{2,29}$`) and then looked up (`new/page.tsx:17-21`). Redirect targets are built from the handle stored in the database: `profilePath` uses `encodeURIComponent` (`actions.ts:60`). The `vouch` notice parameter is an allow-list enum (`[handle]/page.tsx`). The proxy builds `?next=` with `encodeURIComponent`, and the consumers (`/auth/callback`, `/onboarding`) check it with `isSafeReturnPath` (no `//`, no backslash, no control characters, same origin) | Pass |
| Text rendering | Vouch bodies, names and handles render as React text nodes. No `dangerouslySetInnerHTML`, no `innerHTML`, no auto linking, and the only `href` values are built from fixed paths and encoded handles or uuids (grep of `src/features/vouches`, `src/app/(app)/vouches`, `page-rows.ts`, `card-profiles.ts`, `section-list.tsx`). `fill()` uses `String.replace` with a number, so there is no injection path | Pass |
| Links | All new `Link` elements use `prefetch={false}`, so a prefetch cannot run a vouch lookup or a write | Pass |
| Prefetch guard | The profile page passes `prefetch` to `getPageRows` and `getVouchState`; a prefetch makes no per viewer lookup, so it can never show the edit state | Pass |
| Headers and caching | `/vouches` and `/vouches/...` are in `APP_ROUTES` (`proxy.ts:17`): signed out visitors are redirected to `/sign-in?next=...`, signed in responses get `private, no-store`. The sign in redirect now sets `private, no-store` itself (`proxy.ts:83`). Profile pages are `no-store` for signed out visitors as well (`proxy.ts:88`), because the vouch button and sections vary by viewer. `isAppRoute` matches exactly or with `/`, so `/vouchesx` is not affected | Pass |
| Service worker | `/vouches` is in the network-only list (`network-only.ts:3`) and `network-only.test.ts` covers it | Pass |
| Security headers | The new routes are matched by the proxy, so they get the nonce CSP and the static headers. `vouches` is a reserved handle (migration `20261202134453_reserve_vouches_handle.sql`) so a profile cannot take the path | Pass |
| Robots and indexing | `robots.ts` disallows `/vouches$`, `/vouches?` and `/vouches/`, and `robots.test.ts` checks it. All three pages set `noindex, nofollow`. The routes are not in the sitemap | Pass |
| Error output | `mapDbError(error, "vouch")` returns only string keys, never database text (`errors.ts`). `fail()` matches on the database message only to pick a result kind and never returns it (`actions.ts:34-44`). Unknown codes give the generic message | Pass |
| Logging | `logDbError` writes the scope and the code only. The vouch code logs no body, id, handle or audience. No `console.*` in the new code | Pass |
| Secrets | No `service_role`, `SECRET`, admin client import or `process.env` use in the new code. `proxy.ts` uses only the two public Supabase values, which already existed. The diff touches `supabase/seed/cast.ts` (two invented demo vouches), which is an allowed place anyway. `.env` files are not in the diff | Pass |
| Database access | New reads use the session client, select granted columns only and never `audience`, `hidden_by_subject` or `updated_at` (`queries.ts:7`). `hidden` comes only from `my_received_vouches` (`:83`) | Pass |
| Mutation of stale state | `updateVouch` and `saveTop8` call `revalidatePath` on failure as well, so a failed write does not leave a stale page (`actions.ts:127,190`) | Pass |

## Findings
### Medium: proxy matcher skips handles that start with an asset name (carried over from Spec 04)
`src/proxy.ts`, `config.matcher.source` (about line 96). The negative lookahead `(?!_next/static|...|brand|icons|serwist|...)` has no trailing `/` or end anchor. A profile page such as `/brandon` or `/iconsmith` is not run through the proxy, so it misses the nonce CSP, the session refresh and the `no-store` header that Spec 05 now also applies to signed out profile pages. Static headers from `next.config.ts` still apply, and dynamic pages are not cached by default, so no data leak was found. The new `/vouches` routes are not affected. Not fixed here because it is outside this spec and not Critical or High. Fix later by anchoring each entry, for example `brand(?:/|$)`.

### Low: handle is not encoded in two redirects
`src/app/(app)/vouches/new/page.tsx:34`, `src/app/(app)/vouches/[id]/edit/page.tsx:41` and `src/features/vouches/vouch-form.tsx:111,139` build `/${handle}` without `encodeURIComponent`. The handle is read from the database and the table constrains it to `[a-z][a-z0-9_]{2,29}`, so nothing unsafe can reach the URL today. Use `encodeURIComponent` for consistency with `actions.ts:60`.

### Low: no rate limit on `createVouch`
`actions.ts:63`. A signed in user can call the action in a loop. The database allows one vouch per author and subject pair and only for eligible connections, so volume is bounded by the user's own connections. The decision not to rate limit is already in `docs/DEPLOYMENT.md`. Revisit before launch with the other actions.

### Low: signed out profile pages are no longer cacheable
`src/proxy.ts:88`. A deliberate trade-off: correctness of the per viewer button and sections over edge caching. It may cost speed on mobile data for popular pages. Measure before changing.

### Low: `fail()` reads the database message text
`actions.ts:39` checks `error.message.includes("vouches_author_subject_key")` in addition to `mapDbError`. The text is not shown to the user. It duplicates a row of the error map, so a renamed constraint would silently lose the `exists` kind. Better to have `mapDbError` return the kind.

## Not checked
- No live run against the hosted app and no dynamic testing. Header values were read from code, not from a response.
- No new dependency was added in this spec, so no package audit was run.
- Row Level Security and the SQL functions are covered by the privacy review (`docs/reviews/05-privacy-review.md`), not repeated here.
