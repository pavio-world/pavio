# Privacy review: Spec 04 search and the directory (task 15.1)
Reviewer: privacy-reviewer agent. Branch `spec/04-search-directory`, diff against `main`. Read-only review of `src/features/search/`, `src/app/(public)/search/`, `src/proxy.ts`, `src/lib/pwa/network-only.ts` and the `supabase/seed/cast.ts` diff. No migration was added.
**Verdict:** Critical 0, High 0, Medium 0, Low 3. No fix was needed.

## Checks
1. **Rendered fields are the public ones the function returns: pass.** `search_directory` returns a fixed table of public `profiles` and `business_details` columns. The card renders name, handle, type, category and city, tags, a bio excerpt and the dot colour. `searchTrust` is carried but not rendered. `profile_id` is only a React key. No other table is read.
2. **Searcher id comes from the server and passes `uuidSchema`: pass.** `page.tsx` takes it from `getActingContext()`. `searcher.ts` runs `uuidSchema.safeParse` and falls back to anonymous. No URL parameter can supply it. The database checks `acts_as(p_searcher)` again.
3. **No query text, city or id in a log, error, header or title: pass.** The only log call is `logDbError("search.query", error)`, which prints the scope and error code. Errors map to fixed keys. The rpc is a POST. The title is the static "Pavio" with `noindex`. `x-pathname` has no query string. Search links use `prefetch={false}` and `/search` is network only in the service worker.
4. **Appearances only for rows shown, on a submitted search: pass.** Short queries and prefetch requests make no database call. The function records exactly the ids of the page it returns. A bad page raises `PT422` before anything is recorded.
5. **Session client only: pass.** `query.ts` and `signed-in.ts` use `@/lib/supabase/server`. No admin client or secret key appears in scope. `silence.test.ts` guards this.

## Findings
**Low**
1. A search counts on any GET with `q`, so a reload or shared link records an appearance. The form is a plain GET, so a submit cannot be told apart. Accepted, recorded in decision 014.
2. A searcher's own profile counts as an appearance (existing database behaviour, not in this diff). Possible later migration.
3. `robots.ts` disallows `/search`, so crawlers never see its `noindex`. Informational, not a leak.

## Seed diff
Invented data only, inside `supabase/seed/`. No relationship connects a person to a page they manage.

## Not checked
pgTAP, Vitest and Playwright suites were not run by the reviewer.
