# Spec 04 (search and the directory): security review
Task 15.2. No `security-reviewer` agent is available, so the review was done directly by reading the code against `docs/SECURITY.md`. Scope: `src/app/(public)/search/page.tsx`, `src/features/search/` (params, query, search-args, searcher, decision, pagination, normalise-query, search-form, signed-in), `src/proxy.ts` (`isSearchPath`, `isAssetPath`, matcher), `src/app/robots.ts`, `src/lib/pwa/network-only.ts`, and a search for secrets and `NEXT_PUBLIC_` values.

**Result: 0 Critical, 0 High, 1 Medium, 0 Low. No code changes were made for this review.**

## Checks
| Area | Check | Result |
|---|---|---|
| Parameters | Every parameter goes through Zod in `parseSearchParams`: `q` (`normaliseQuery`: whitespace collapsed, control characters removed, 100 code points), `type` (enum, falls back to `all`), `city` (fixed list of ten towns, else null), `page` (1 to 3 digits, 1 to 50, else 1). Arrays take the first value. Any parse failure falls back to a safe default, never throws | Pass |
| Unknown parameters | Ignored. Only the four known keys are read | Pass |
| Injection | The only data access is `supabase.rpc("search_directory", ...)` with typed arguments built by `buildSearchArgs`. No string SQL, no `dangerouslySetInnerHTML`. The query text is rendered as a React text node (escaped) and goes into links through `URLSearchParams` | Pass |
| Searcher identity | `p_searcher` comes from `getActingContext()` and `uuidSchema`, never from a parameter. The function also checks `acts_as(p_searcher)` and treats a failure as anonymous, so a direct call with another profile id cannot record appearances for it | Pass |
| Client | `runSearch` uses the session client (`createClient`) and is `server-only`. The admin client is not imported | Pass |
| Secrets | No `process.env`, `NEXT_PUBLIC_`, admin or service key reference in `src/features/search/` or the route (the only `NEXT_PUBLIC_` uses are the two Supabase public values in `proxy.ts`, which are meant to be public) | Pass |
| Error output | `logDbError` writes only the scope and the error code. The user sees fixed Error_Map text. No query, city or id is logged | Pass |
| Prefetch | `isPrefetchRequest` stops a prefetched request from running a search, in addition to the matcher skipping prefetch. Links use `prefetch={false}` | Pass |
| Caching | `isSearchPath` matches `/search` and `/search/...` only (not `/searchlight`). The proxy sends `Cache-Control: private, no-store` for it, signed in or not. `network-only.ts` lists `/search`, so the service worker stores nothing | Pass |
| Headers | `/search` is not an asset path and is matched by the proxy, so it gets the nonce CSP and the static security headers. `isAssetPath` is exact or `prefix/`, so it is not widened by the lookalike paths | Pass |
| Robots | `robots.ts` disallows `/search$`, `/search?` and `/search/`; `robots.test.ts` checks `/searchlight` stays open. The page sets `noindex, nofollow`. `/search` is not in the sitemap | Pass |
| Open redirect | The search route performs no redirect. The back link target comes from session claims, not a parameter | Pass |
| Denial of service | Query capped at 100 code points, page at 50, page size fixed at 20 by the App, minimum length enforced in both code and SQL | Pass |

## Findings
### Medium: proxy matcher skips handles that start with an asset name (pre-existing, not part of `/search`)
`src/proxy.ts`, `config.matcher.source`. The negative lookahead `(?!_next/static|...|brand|icons|serwist|...)` has no trailing `/` or end anchor. A profile page such as `/brandon` or `/iconsmith` starts with `brand` or `icons`, so the proxy does not run for it. Those pages then miss the nonce CSP, the session refresh and the signed in `no-store` header. Static headers from `next.config.ts` still apply, and Next.js marks dynamic pages as not cacheable by default, so no data leak was found. `/search` is not affected. Not fixed here because it is outside spec 04 and is not Critical or High. Suggested fix for a later change: anchor each entry, for example `brand(?:/|$)`, and likewise for `icons`, `serwist` and the file names.

## Notes (not findings)
- Search text is in the URL, so Vercel request logs may hold it. This is already recorded in `docs/SECURITY.md` and needs a line in the privacy policy before real users arrive.
- There is no rate limit on search. The decision is in `docs/DEPLOYMENT.md`.

## Not checked
- No live run against the hosted app and no dynamic testing. Header values were read from code, not from a response.
