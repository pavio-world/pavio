# Implementation Plan: 04 Search and the Directory

## Overview

This plan builds the `/search` screen on top of the finished `public.search_directory` function, on the branch `spec/04-search-directory`. There is no migration and no pgTAP test: the database already decides who is public, how rows rank and what an appearance counts. The plan starts with the pure logic (query normaliser, parameter parser, city list, search decision, pagination, argument builder, searcher id, result view model, suggestions, signed in check), then the Error_Map row, the one server only query module, the page and its components, the entry points, the caching and crawling rules, the translations, the source scan and the Playwright tests. It ends with the demo data step, the Swahili review, the final checks, the documents, the three reviewers and the pull request.

Implementation language: TypeScript (strict) with Next.js App Router and React. There are no property based tests in this spec (Req 17.11). The four correctness properties of the design are checked by example based unit tests over tables of inputs and by the source scan, and are named in the tasks that write them. Component markup tests use `renderToStaticMarkup(createElement(...))` inside `.test.ts` files, because the unit project includes only `src/**/*.test.ts`. All tests in this plan are required.

Tasks marked **Needs Dominic** stop for his decision, his accounts or his merge. At such a task, do only the first step, show Dominic what he must decide, and wait for his answer. Never invent, print or ask for a credential. Never edit `.env` or `.env.local`. Never touch `supabase/seed/` or run a seed without his approval.

Every task ends with the **Close-out** in Notes. A string is added to `en.ts` and `sw.ts` together, in a separate `feat(i18n)` commit, in the task that first uses it. Task 8 then checks the full set.

## Tasks

- [x] 1. Branch and commit state
  - [x] 1.1 Confirm the branch and the clean state
    - Run `git branch --show-current` and confirm `spec/04-search-directory` (the branch exists; do not create it)
    - Run `git status` and `git log --oneline -5`; confirm `requirements.md` and `design.md` are committed and pushed, and that the only other changes are `tasks.md` and, if still untracked, `docs/kiro-prompts/04-search-directory.md`
    - If anything else is modified or the branch differs, stop and show Dominic `git status`. Never stash, reset or discard
    - _Requirements: 21.1_

  - [x] 1.2 Commit the tasks file and the brief, then push
    - Stage `.kiro/specs/04-search-directory/tasks.md` by path and commit `docs(kiro): add spec 04 tasks`
    - If `docs/kiro-prompts/04-search-directory.md` is untracked, commit it on its own as `docs(kiro): add spec 04 prompt` (decision j)
    - Run `git push -u origin spec/04-search-directory`
    - _Requirements: 21.1, 21.6_

- [x] 2. Pure logic and its unit tests
  - [x] 2.1 Add the City_List and the row type
    - Add `src/config/cities.ts` with `CITIES` (the ten towns of design section 8, `as const`) and the `City` type
    - Add `src/features/search/types.ts` with `SearchRow`: the generated `search_directory` row with `bio`, `avatar_path`, `category`, `city` and `country` spelled out as `string | null`
    - Run `npm run typecheck`; assigning the generated rows to `SearchRow[]` must compile without a cast
    - Commit: `feat(search): add city list and search row type`
    - _Requirements: 4.3, 7.1_

  - [x] 2.2 Add the Query_Normaliser with tests
    - Add `src/features/search/normalise-query.ts` with `normaliseQuery`, `MIN_LENGTH` (2) and `hasMinLength`, as in design section 1: collapse whitespace runs, delete `\p{Cc}`, trim, cut to 100 code points with `Array.from`, trim the end; no lowercasing; `hasMinLength` counts code points after removing spaces. No database, network or React import
    - Add `normalise-query.test.ts`: multiple spaces, tab, line break, control characters, leading and trailing space, Swahili and other non ASCII letters, an emoji as one character, the 100 code point cut; `hasMinLength` for `""`, one character, one character plus spaces, two characters, an emoji alone, and agreement with the SQL rule `length(replace(v_query, ' ', '')) < 2`
    - **Property 1 (the database is called only for a submitted query of at least 2 code points)**, normaliser half, is checked here by the table above
    - Run `npm test -- normalise-query`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add query normaliser`; `test(search): unit test query normaliser and minimum length`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 17.1, 17.2_

  - [x] 2.3 Add the Search_Params_Parser with tests
    - Add `src/features/search/params.ts` with `parseSearchParams`, `SearchRequest`, `PAGE_SIZE` (20) and `PAGE_CAP` (50), as in design section 1: one Zod schema per field with `.catch()`; repeated parameters use the first value; `type` falls back to `all`; `city` is trimmed, cut to 60 code points and accepted only on exact equality with a `CITIES` entry; `page` accepts only `^\d{1,3}$` from 1 to 50, else 1; `touched` is true when any of `q`, `type`, `city` or `page` was present; the object has no searcher field; the function never throws
    - Add `params.test.ts`: `q`; `type` valid, invalid and absent; `city` in the list, not in it, empty, longer than 60; `page` valid, `0`, negative, `1.5`, `abc`, `51`, absent; arrays; hostile keys (`searcher`, `p_searcher`, `profile`, `user` with valid uuids) leaving exactly the keys `query`, `type`, `city`, `page`, `touched`; `touched` cases
    - **Property 4 (the searcher id is never read from the URL)**, parser half, is checked here
    - Run `npm test -- params`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add search params parser`; `test(search): unit test search params parser`
    - _Requirements: 3.7, 4.1, 4.4, 5.1, 5.9, 10.5, 17.3_

  - [x] 2.4 Add the Search_Decision with tests
    - Add `src/features/search/decision.ts` with `shouldRunSearch(query, isPrefetch)`, `searchMode(request, isPrefetch)` returning `"empty" | "hint" | "run"` and `isPrefetchRequest(headers)` (true for the header `next-router-prefetch` or `purpose: prefetch`), exactly as in design section 1
    - Add `decision.test.ts`: `shouldRunSearch` for `""`, `"a"`, `"a  "`, an emoji, `"ab"`, `"é"`, a Swahili word, tab and newline only; `searchMode` for a bare `/search` (`empty`), `?q=` (`hint`), `?q=a` (`hint`), `?type=person` with no query (`hint`), a valid query (`run`), and a valid query on a Prefetch_Request (`empty`); `isPrefetchRequest` for both headers and neither
    - **Property 1**, decision half, is checked here
    - Run `npm test -- decision`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add search decision`; `test(search): unit test search decision and prefetch guard`
    - _Requirements: 2.1, 2.2, 2.3, 3.3, 3.5, 3.6, 17.5_

  - [x] 2.5 Add the Pagination_Model with tests
    - Add `src/features/search/pagination.ts` with `paginate(request, rowCount)` returning `{ state, prevHref, nextHref }` and `searchHref(request, page)`, as in design section 4: Next only when `rowCount === PAGE_SIZE` and the page is below `PAGE_CAP`; Previous when the page is above 1; `beyond` for a page above 1 with no rows; `searchHref` builds `/search?` with `URLSearchParams` in the order `q`, `type`, `city`, `page`, omitting `type=all`, a null city and `page=1`
    - Add `pagination.test.ts`: first page full and short, middle page, last page, empty page 2 (`beyond`, Previous kept), page 50 with 20 rows (no Next), page 1 with 0 rows (`last`); `searchHref` keeps `q`, `type` and `city`, omits defaults, and encodes `&`, `#` and spaces
    - Run `npm test -- pagination`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add pagination model`; `test(search): unit test pagination model`
    - _Requirements: 5.3, 5.4, 5.5, 5.6, 5.8, 17.4_

  - [x] 2.6 Add the argument builder and the searcher id with tests
    - Add `src/features/search/search-args.ts` with `buildSearchArgs(request, searcher)` exactly as in design section 1: `p_query`, `p_limit` 20, `p_offset` (page minus 1) times 20, and `p_type`, `p_city`, `p_searcher` present only when set; the file holds no `rpc` text and is the only file allowed to contain `p_searcher`
    - Add `src/features/search/searcher.ts` with `searcherIdOf(ctx)`: the Acting_Profile id when `ctx` is non null and the id passes `uuidSchema` from `src/lib/validation.ts`, else `null`; import the context type from `@/features/acting-as/helper` as a type only
    - Add `search-args.test.ts` (keys omitted when empty, never `""`, offset maths for pages 1, 2 and 50, no searcher key by default) and `searcher.test.ts` (null context, valid person, valid business, invalid id string)
    - **Property 4**, builder and searcher half, is checked here
    - Run `npm test -- search-args searcher`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add search argument builder and searcher id`; `test(search): unit test search arguments and searcher id`
    - _Requirements: 4.2, 4.5, 5.2, 10.1, 10.2, 10.3, 10.4, 10.8, 17.3_

  - [x] 2.7 Add the Result_View_Model with tests
    - Add `src/features/search/result-view-model.ts` with `toResultCard(row)` and `excerptOf(bio)` as in design section 3: `href` as `/` plus `encodeURIComponent(handle)`, `typeKey`, the first 5 tags and `moreTags`, `meta` from category and city joined with ` · `, a bio cut at 120 code points with `…` or `null` when blank, and `searchTrust` copied. The output has no `avatar_path`, `country` or `rank`. No database, network or React import
    - Add `result-view-model.test.ts`: a person, a business with a category, a row with no tags, no city and no bio, a bio of exactly 120 and of 121 code points with an emoji at the cut, more than 5 tags, a handle that needs encoding, `avatar_path`, `country` and `rank` absent from the output, `search_trust` carried as a number
    - Run `npm test -- result-view-model`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add result view model`; `test(search): unit test result view model`
    - _Requirements: 7.1, 7.3, 7.4, 7.7, 9.1, 17.7_

  - [x] 2.8 Add the suggestions constants with tests
    - Add `src/features/search/suggestions.ts` with `SUGGESTION_WORDS` (`nutritionist`, `plumber`, `investor`, `founder`, `cafe`, in that order, `as const`), `SuggestionWord` and `suggestionHref`; the file has no `import` line
    - Add `suggestions.test.ts`: the exact five words in order, `suggestionHref` returns `/search?q=` plus the word, and no word is a key of either string catalogue (import `en` and `sw`)
    - Run `npm test -- suggestions`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add suggestion words`; `test(search): unit test suggestion words`
    - _Requirements: 6.2, 6.3, 17.13_

  - [x] 2.9 Add the signed in check with tests
    - Add `src/features/search/signed-in.ts` with the pure `isSignedIn(claims)` (true only for a non empty string `sub`) and the server only `readSignedIn()` that creates the session client, calls `auth.getClaims()` once and returns `isSignedIn(data?.claims)`; it calls no `rpc` and no `.from(`
    - Add `signed-in.test.ts`: `isSignedIn` is false for `null`, `undefined`, `{}` and `{ sub: "" }`, and true for `{ sub: "<uuid>" }`. If the `server-only` import stops the unit project loading the file, mock `server-only` the way the existing query tests do; do not split the file
    - Run `npm test -- signed-in`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add signed in check from session claims`; `test(search): unit test signed in check`
    - Close-out, then `git push`
    - _Requirements: 11.5, 11.6, 11.7_

- [x] 3. Error_Map row for a bad page
  - [x] 3.1 Map `search.bad_page`
    - Edit `src/lib/supabase/errors.ts`: add the row `["PT422", "search.bad_page", { kind: "message", key: "search.error.badPage" }]`; change nothing else in the file
    - Extend `src/lib/supabase/errors.test.ts`: `PT422 search.bad_page` maps to `search.error.badPage` and an unknown error maps to `error.generic`
    - Add `search.error.badPage` to `en.ts` and `sw.ts` (text in design section 8) in the same push, as its own `feat(i18n)` commit
    - Run `npm test -- errors`, `npm test -- i18n`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): map search bad page error`; `test(search): unit test search bad page error mapping`; `feat(i18n): add search bad page error string`
    - Close-out, then `git push`
    - _Requirements: 5.7, 15.1, 17.6_

- [x] 4. The Search_Query_Module
  - [x] 4.1 Add `runSearch` with mocked client tests
    - Add `src/features/search/query.ts` (`import "server-only"`) with `SearchResult` and `runSearch(request, searcher)` as in design section 1: return `{ ok: true, rows: [] }` without touching the database when `shouldRunSearch(request.query, false)` is false; otherwise `createClient()` from `src/lib/supabase/server.ts` (never the secret key), one `supabase.rpc("search_directory", buildSearchArgs(...))` with no `get: true`; on error call `logDbError("search.query", error)` and return `badPage` when `mapDbError` gives the key `search.error.badPage`, else `generic`. The file selects from no table and imports no `supabase/admin`
    - Add `query.test.ts` with a mocked `createClient`: a short query makes no `rpc` call; `"ab"` makes exactly one call with the expected arguments; the searcher key appears only when passed; success returns the rows unchanged; `PT422 search.bad_page` gives `badPage`; any other error gives `generic`; **Property 3 (no query text, city or searcher id is logged or returned)**: make `rpc` fail with a message holding the query, city and id, then assert every `console.error` argument and the returned object contain none of them
    - **Property 1**, query half, is checked here
    - Run `npm test -- query`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add the search query module`; `test(search): unit test search query module with a mocked client`
    - _Requirements: 2.1, 2.5, 5.2, 5.7, 6.5, 10.6, 14.3, 14.4, 16.2, 16.3, 16.4, 17.9_

  - [x] 4.2 Checkpoint: all checks pass
    - Ensure all tests pass, ask the user if questions arise. Run `npm run typecheck`, `npm test` and `npm run lint`; fix any failure at its cause and never weaken or delete a test
    - Close-out, then `git push`
    - _Requirements: 19.2_

- [x] 5. The search page, form and states
  - [x] 5.1 Build the SearchBox and the SearchForm with tests
    - Add `src/features/search/search-box.tsx` (server component, props `lang`, `defaultValue?`, `compact?`, `children?`): a plain `<form method="get" action="/search" role="search">` with a label, an `Input` (`type="search"`, `name="q"`, `enterKeyHint="search"`, `autoComplete="off"`, `maxLength={100}`), a submit `Button` of at least 44 px and the children; `compact` hides the label with `sr-only` and uses the outline button
    - Add `src/features/search/search-form.tsx`: `SearchBox` plus a native `<select name="type">` and a native `<select name="city">` filled from `CITIES`; the first option of each has the value `""`; the chosen type and city stay selected; the grid is one column at 360 px; no handler and no state
    - Add `search-form.test.ts`: `method="get"` and `action="/search"`; the input attributes; the value shown after a search; the city options match `CITIES` with an empty first option; the selected type and city; no `onChange` and no `"use client"`
    - Add the strings these use (`search.q.label`, `search.submit`, `search.type.*`, `search.city.*`) to `en.ts` and `sw.ts`
    - Run `npm test -- search-form`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add search box and search form`; `test(search): unit test search form markup`; `feat(i18n): add search form strings`
    - _Requirements: 1.2, 1.3, 1.4, 1.7, 2.4, 4.3, 4.6, 11.4, 15.1_

  - [x] 5.2 Build the ResultCard and the ResultList with tests
    - Add `src/features/search/result-card.tsx` (props are the `toResultCard` model plus `lang`): `InitialsAvatar` on the dot colour marked decorative, one `<h3>` holding the one link to `/<handle>` with `prefetch={false}` and an `after:absolute after:inset-0` layer, the `@handle`, the translated type label, tags with `+N`, the `meta` line, the bio as plain text in a `<p>`, `min-h-11` target, a brand blue focus ring through `has-[a:focus-visible]:ring-2`, `break-words` on names; it renders no `avatar_path`, `country`, `rank` or `search_trust`
    - Add `src/features/search/result-list.tsx` (`ResultList({ rows, lang })`): a `<ul>` with one `<li className="relative">` per row from `toResultCard`, in the returned order; no `sort`, `filter`, `reverse`, `slice` or `new Set`
    - Add `result-card.test.ts`: **Property 2 (the page shows exactly the rows the function returned, in order)**: one `<li>` per row, the `href`s in input order for a list of 20, an empty list, rows with null fields, repeated handles kept; a person and a business show different type labels as text; a bio with `<script>` is escaped; none of `avatar_path`, `country`, `rank` or the trust value appears in the markup; exactly one `<a` per card
    - Add the strings these use (`search.card.*`) to `en.ts` and `sw.ts`
    - Run `npm test -- result-card`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add result card and result list`; `test(search): unit test result card markup`; `feat(i18n): add search result strings`
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 8.1, 8.2, 8.3, 8.4, 9.2, 15.1_

  - [x] 5.3 Build the SuggestionsRow, the BackHomeLink and the Pager with tests
    - Add `src/features/search/suggestions-row.tsx`: maps `SUGGESTION_WORDS` to `Link`s with `prefetch={false}`; the text is `t(lang, "search.suggest." + word)` and the `href` is `suggestionHref(word)`; the word itself is never passed to `t()`
    - Add `src/features/search/back-home-link.tsx` (`BackHomeLink({ signedIn, lang })`): `null` when `signedIn` is false; otherwise a `Link` to `/home` with `prefetch={false}`, `min-h-11` and the text of `search.backHome`
    - Add `src/features/search/pager.tsx`: Previous and Next as `Link`s with `prefetch={false}` from `paginate` and `searchHref`, inside a `<nav>` labelled `search.pager`; nothing is rendered when both links are null
    - Extend `suggestions.test.ts` with `renderToStaticMarkup` of `SuggestionsRow` in `en` and `sw`: link texts differ between languages for all five, the Swahili texts are the drafted labels, every `href` equals `/search?q=` plus the English word and is identical in both languages, no Swahili label appears in any `href`. Add `back-home-link.test.ts`: `signedIn` true renders one link to `/home` with `min-h-11` and the text "Back to home" in `en` and "Rudi nyumbani" in `sw`; `signedIn` false renders an empty string
    - Add the strings these use (`search.suggestions.title`, `search.suggest.*`, `search.backHome`, `search.pager`, `search.prev`, `search.next`) to `en.ts` and `sw.ts`
    - Run `npm test -- suggestions back-home-link`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): add suggestions row, back home link and pager`; `test(search): unit test suggestions row and back home link`; `feat(i18n): add search navigation strings`
    - _Requirements: 2.7, 5.3, 5.6, 6.1, 6.2, 6.3, 11.5, 11.6, 15.1, 15.7, 17.13_

  - [x] 5.4 Build the Search_Page at `/search`
    - Add `src/app/(public)/search/page.tsx` (server component) with `export const metadata = { title: "Pavio", robots: { index: false, follow: false } }`. Flow of design section 1: `await` `searchParams`, `headers()`, `getInterfaceLanguage()` and `readSignedIn()` together; `parseSearchParams`; `searchMode(request, isPrefetchRequest(h))`; only inside `mode === "run"` call `getActingContext()` and `runSearch(request, searcherIdOf(...))`, and call `runSearch` in exactly one place
    - Render from the state, with `BackHomeLink` first and the `SearchForm` in every state: `empty` shows the `SuggestionsRow`; `hint` shows `search.hint.short`; a failed result shows `<p role="alert">` with `error.generic` or `search.error.badPage` and a retry link to `searchHref(request, request.page)`; page 1 with no rows shows `search.none.title` and `search.none.body`; a page above 1 with no rows shows `search.noMore` and Previous; rows show an `<h2>` `search.results.for` with the query as escaped text, the line `search.results.onPage` with the count and the page, the `ResultList` and the `Pager`
    - Add the strings these use (`search.title`, `search.hint.short`, `search.results.*`, `search.page`, `search.none.*`, `search.noMore`) to `en.ts` and `sw.ts`
    - Add no `loading.tsx`, no reserved handle and no migration; run `src/lib/supabase/reserved-handles.test.ts` and confirm it passes unchanged
    - Run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`
    - Commits: `feat(search): add search page`; `feat(i18n): add search page strings`
    - Close-out, then `git push`
    - _Requirements: 1.1, 1.5, 1.6, 2.1, 2.2, 2.3, 2.6, 2.8, 2.9, 3.5, 3.6, 5.5, 5.7, 6.1, 6.4, 6.5, 6.6, 10.1, 10.2, 10.3, 10.4, 10.8, 11.7, 13.1, 14.5, 16.1, 16.3_

- [x] 6. Entry points
  - [x] 6.1 Add the search box to the landing page and `/home`
    - Edit `src/app/(public)/page.tsx`: `<SearchBox compact lang={lang} />` between the tagline and the sign in button; keep one blue action, "Sign in"
    - Edit `src/app/(app)/home/page.tsx`: `<SearchBox compact lang={lang} />` under the `h1`
    - Run `npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:e2e` (existing landing and home tests must still pass)
    - Commit: `feat(search): add search box to landing and home pages`
    - _Requirements: 11.2, 11.4_

  - [x] 6.2 Link the nav item and the 404 page, with source tests
    - Edit `src/app/(app)/layout.tsx`: the `nav.search` item gets `href: "/search"` and `prefetch={false}`; leave `isCurrent` as it is
    - Edit `src/app/not-found.tsx`: a second link, `Button asChild variant="outline"`, to `/search` with `prefetch={false}`, text from `search.entry.notFound`, always shown
    - Add `src/features/search/entry-points.test.ts` (reads source files): the nav link has `href` `/search` and `prefetch={false}`; the not found page links to `/search` with `prefetch={false}`; the landing and `/home` pages render `<SearchBox`; the search box file has no handler
    - Add `search.entry.notFound` to `en.ts` and `sw.ts`
    - Run `npm test -- entry-points`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run test:e2e`
    - Commits: `feat(search): link search from nav and not found page`; `test(search): unit test entry point sources`; `feat(i18n): add search not found string`
    - Close-out, then `git push`
    - _Requirements: 2.7, 11.1, 11.3, 15.1_

- [x] 7. Caching and crawling rules
  - [x] 7.1 Send `private, no-store` for `/search`
    - Edit `src/proxy.ts`: add an exported pure `isSearchPath(pathname)` (`=== "/search"` or `startsWith("/search/")`) and extend the final condition to `isAppRoute(pathname) || isSearchPath(pathname) || (data?.claims && isProfilePath(pathname))`; leave the matcher unchanged so prefetch requests still skip the Proxy
    - Extend `src/proxy.test.ts`: `isSearchPath` accepts `/search` and `/search/x` and rejects `/searcher` and `/searchlight`; a signed out and a signed in request for `/search` get `Cache-Control: private, no-store`; **Property 3**, header half: `proxy()` for `/search?q=SECRETWORD&city=Nairobi` sets no header value containing `SECRETWORD` or `Nairobi`
    - Run `npm test -- proxy`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(search): send no-store for the search route`; `test(search): unit test search route cache headers`
    - _Requirements: 12.1, 12.5, 14.6, 17.10_

  - [x] 7.2 Bypass the service worker for `/search`
    - Edit `src/lib/pwa/network-only.ts`: add `"/search"` to `NETWORK_ONLY_PREFIXES`
    - Extend `src/lib/pwa/network-only.test.ts`: `/search`, `/search?q=a` and `/search/x` are network only; `/searcher` and `/searchlight` are not
    - Run `npm test -- network-only`, `npm run typecheck` and `npm run lint`
    - Commits: `feat(pwa): bypass service worker cache for search`; `test(pwa): unit test search network only prefix`
    - _Requirements: 12.2, 12.4, 17.10_

  - [x] 7.3 Disallow `/search` in robots and keep it out of the sitemap
    - Edit `src/app/robots.ts`: add `"/search$"`, `"/search?"` and `"/search/"` to `disallow`; leave every existing entry unchanged; `src/app/sitemap.ts` stays unchanged
    - Extend `src/app/robots.test.ts`: the three new entries are present; a small matcher in the test (`$` as end of path, others as prefix) blocks `/search`, `/search?q=a` and `/search/x` and leaves `/searchlight` and `/searcher` open; the sitemap holds no `/search`; the existing entries still pass
    - Extend `src/features/search/entry-points.test.ts`: the source of `src/app/(public)/search/page.tsx` holds `index: false` and `title: "Pavio"`
    - Run `npm test -- robots entry-points`, `npm run typecheck`, `npm run lint` and `npm run build`
    - Commits: `feat(search): disallow search in robots`; `test(search): unit test robots rules, sitemap and search metadata`
    - Close-out, then `git push`
    - _Requirements: 12.3, 13.1, 13.2, 13.3, 14.5_

- [x] 8. Translations
  - [x] 8.1 Check parity and list the new Swahili strings
    - Run the existing key parity test (`src/lib/i18n/index.test.ts`); confirm `en.ts` and `sw.ts` hold the same key set and that every key of the design section 8 table (30 keys, `search.title` to `search.backHome`) exists and is non empty in both
    - Search `src/features/search`, `src/app/(public)/search`, the two entry point pages, the nav item and `not-found.tsx` for any user visible literal outside `t()` and move it into both files
    - Read the Swahili against the draft table and check it reads naturally for Kenyan readers (the five suggestion labels, "Rudi nyumbani", the hint and the empty state)
    - Write every new Swahili string (key, English text, Swahili text) into a scratch section of `DEVLOG.md` for the pull request, and note that the second native speaker check in `docs/LEGAL.md` stays open
    - Run `npm test -- i18n`, `npm run typecheck` and `npm run lint`
    - Commit: `feat(i18n): complete spec 04 english and swahili strings` (only if files changed)
    - Close-out, then `git push`
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7, 17.10_

- [x] 9. Silence test
  - [x] 9.1 Add the source scan
    - Add `src/features/search/silence.test.ts` in the style of `src/features/view-as/silence.test.ts`: scan only the non test files under `src/features/search/` and `src/app/(public)/search/`, and **fail on any match; there is no warn only mode**
    - Rules of design section 9: `"use client"`, `useEffect`, `setTimeout`, `setInterval`, `onChange`, `useRouter`, `requestSubmit`, `fetch(`, `sendBeacon`; an import of `supabase/admin`; `NEXT_PUBLIC_`; any `.from(`; `rpc("search_directory"` outside `query.ts`; `get: true`; `p_searcher` outside `search-args.ts`; a `console` call that mentions `query`, `city`, `request`, `searcher` or `.message`; a `<Link` with no `prefetch={false}`; `.sort(`, `.reverse(`, `.filter(`, `new Set(` in `result-list.tsx`; `page.tsx` without `index: false`, with more than one `runSearch(` call, or with a `runSearch(` or `getActingContext(` call on a line without `mode === "run"`, or with `.rpc(`; `page.tsx` without a `<BackHomeLink` that receives `signedIn`; `.rpc(` or `.from(` in `signed-in.ts`; an `import` line in `suggestions.ts`; `t(` applied to a `SUGGESTION_WORDS` value
    - Prove each rule with a deliberately bad fixture string inside the test and an allowed fixture, then run the scan on the real files. Shared modules (`mapDbError`, `logDbError`, `getActingContext`) are outside the scan
    - Run `npm test -- silence`, `npm run typecheck` and `npm run lint`
    - Commit: `test(search): add source scan that search is submit only and silent`
    - Close-out, then `git push`
    - _Requirements: 2.4, 2.5, 8.2, 8.3, 14.3, 14.6, 16.2, 16.3, 16.4, 17.8, 17.9, 17.12_

- [x] 10. Playwright smoke tests
  - [x] 10.1 Add the route, header and no search without submit tests
    - Add `tests/e2e/search.spec.ts` (360 px and 1440 px projects) with tests that run no search: `/search` renders signed out in English and in Swahili after the language button; typing into the box and waiting does not navigate and sends no request whose URL carries `q=`, and pressing Enter does; `/search?q=a` shows the hint and no result list; a suggestion link in English has `q=` and the English word in its `href`; `/search?q=a` returns `Cache-Control` containing `private` and `no-store` and a `noindex` robots meta tag; `robots.txt` has `Disallow: /search$`; `sitemap.xml` has no `/search`; no Cache Storage entry has a `/search` path after the visit; a signed out Visitor sees no `a[href="/home"]` and no "Back to home" or "Rudi nyumbani" text, in English and in Swahili
    - Run `npm run test:e2e` (set `E2E_PORT` if port 3000 is busy)
    - Commit: `test(search): add e2e tests for the search route, headers and submit only rule`
    - _Requirements: 18.1, 18.2, 18.3, 18.6, 18.7_

  - [x] 10.2 Add the tests that need demo data
    - In `tests/e2e/search.spec.ts` add: `/search?q=nutritonist` returns cards that link to `/[handle]`; in Swahili, each of the five suggestion links shows its Swahili label and an `href` holding the English word, and pressing the "mwekezaji" link opens `/search?q=investor` with "investor" in the search box. The label and `href` checks run no search; the two tests that press Search skip with a recorded reason when the demo cast is absent from the hosted database
    - Do not add a signed in test: seeded demo emails cannot receive a magic link and the secret key may not be used outside `supabase/seed/`. Record the skip and its reason in the `DEVLOG.md` entry and later in the pull request, as in specs 02 and 03, unless task 11 changes this
    - Run `npm run test:e2e`
    - Commit: `test(search): add e2e tests for results and swahili suggestions`
    - Close-out, then `git push`
    - _Requirements: 6.7, 18.4, 18.5, 18.7_

- [x] 11. **Needs Dominic:** demo data
  - [x] 11.1 **Needs Dominic:** decide the demo data and the login question
    - Do not read credentials, edit `supabase/seed/`, run a seed or change hosted data. Show Dominic these numbered steps, in this order, and stop at the first one that needs him (Req 22.6):
    - 1. The cast in `supabase/seed/cast.ts` has 7 profiles. The eye review lacks: (a) a second cafe in a different city, for example Mombasa (today only Kahawa Corner, Nairobi); (b) an investor who is not also the founder (today Brian Kamau is both); (c) at least 21 profiles that match one broad word, so that page 2 exists. Kiro lists the exact invented profiles it would add (name, handle, tags, city, category) and asks whether to change `supabase/seed/`
    - 2. If he agrees: Kiro edits only files under `supabase/seed/`, shows the diff, and asks him for an explicit yes before running `npm run seed` against the hosted project, then runs `npm run seed:verify` and updates any count the verifier or its tests hold. Commit: `feat(seed): add search demo profiles`
    - 3. If he declines: pagination is proven by unit tests only, and the skipped eye review of page 2 is recorded in `DEVLOG.md` and in the pull request
    - 4. The seeded emails cannot receive a magic link. Option A: Dominic signs in as himself for the signed in review of the Back to home link. Option B: he temporarily changes one demo auth email in the Supabase dashboard to an inbox he controls (edits hosted auth data, needs his explicit yes). Option C: skip the signed in review and e2e test. Never invent, print or log a credential
    - **STOP** and wait for his answers before task 12
    - Run `npm run test:e2e` after any seed change; the demo data tests of task 10.2 must then run instead of skip
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5, 22.6, 18.4, 18.5_

- [x] 12. **Needs Dominic:** Swahili review
  - [x] 12.1 **Needs Dominic:** review the Swahili strings
    - Show Dominic the list from task 8.1 and ask him to approve or correct each string. Do not change a string he has not corrected. Apply his corrections to `sw.ts` only, keeping the key set identical, and run `npm test -- i18n` and `npm run typecheck`
    - **STOP** and wait for his answer before task 13
    - Commit: `fix(i18n): apply reviewed swahili strings for search` (only if he changed any)
    - Close-out, then `git push`
    - _Requirements: 15.3, 15.4_

- [x] 13. Final checks
  - [x] 13.1 Run every check once
    - Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` and `npm run test:e2e` (set `E2E_PORT` if port 3000 is busy); all must pass
    - Check the security advisor (MCP `get_advisors` or `supabase db advisors --linked`): exactly the Advisor_Baseline of 6 `anon` function warnings, 28 `authenticated` function warnings and the leaked password protection warning; anything new is a finding to fix. Check the performance advisor shows nothing new
    - Run no property test and do not run the Property_Suite. Run no pgTAP file, because no policy or function changed. Confirm `git diff main --stat -- supabase/migrations` is empty
    - Confirm no test data was left in the hosted database
    - No commit unless a fix was needed
    - _Requirements: 16.5, 16.6, 17.11, 19.1, 19.2, 19.3_

- [x] 14. Documents
  - [x] 14.1 Update the project documents
    - `docs/ARCHITECTURE.md`: the `/search` route, the `features/search` folder and the one query module; `docs/SECURITY.md`: the route, its caching (`private, no-store`, network only, robots rules, no sitemap), the no logging of queries and the Proxy rule, and the note that hosting platform logs may hold `/search?q=` URLs
    - `docs/future-features.md`: decisions (c) indexable profile pages, (d) a "show me in search" switch and (e) a "Connected" badge; `docs/LEGAL.md`: launch checklist items that the privacy policy must say people are findable in search before real users are admitted, and the search switch of (d); `docs/DEPLOYMENT.md`: the Vercel firewall rate limit on `/search` as a later option, not applied (decision g)
    - `PROGRESS.md` and `DEVLOG.md`: final entry, including the skipped or run signed in e2e test with its reason and any demo data skip. `AGENTS.md` only if a command changed (none expected). `docs/DATABASE.md` only if a migration was added (none expected)
    - Commit: `docs(kiro): update architecture, security and launch notes for spec 04`
    - _Requirements: 14.2, 20.1, 20.2, 20.3, 20.4, 20.6_

  - [x] 14.2 Write the decision records
    - Write `docs/decisions/014-submit-only-search.md`: why a search runs only on a submitted `GET`, the closed paths of design section 5, the second guard in `runSearch`, no `loading.tsx`, `prefetch={false}`, and the accepted repeats (language switch, reload, Back)
    - Write `docs/decisions/015-next-without-a-total.md`: the function returns no total, the App asks for exactly 20 rows, Next shows on a full page, the empty page after an exact multiple of 20, and why not 21 rows
    - Write `docs/decisions/016-search-trust-city-list-and-suggestions.md`: Search_Trust kept in the view model and not rendered until vouches exist, the fixed ten town list and its exact match limit, suggestions as five English constants with only the label translated, and the Back_Home_Link decided from session claims
    - Commit: `docs(kiro): record search submit only, pagination and suggestion decisions`
    - Close-out, then `git push`
    - _Requirements: 20.5_

- [x] 15. Reviews
  - [x] 15.1 Run the privacy-reviewer
    - Invoke `privacy-reviewer`. Ask it to confirm: the rendered fields are the public ones the function returns; the searcher id comes from the server and passes `uuidSchema`; no query text, city or id reaches a log, an error, a header or a title; appearances are recorded only for rows shown, on a submitted search; the function is called with the session client only
    - Fix every Critical and High finding in new atomic commits; save the report as `docs/reviews/04-privacy-review.md`
    - _Requirements: 21.2, 21.4_

  - [x] 15.2 Run the security-reviewer
    - Invoke `security-reviewer` on the route, the Zod validation of every parameter, the headers, the robots rules, the absence of any secret or `NEXT_PUBLIC_` value, and the matcher and `isSearchPath`. Fix every Critical and High finding in new commits; save the report as `docs/reviews/04-security-review.md`
    - _Requirements: 21.2, 21.4_

  - [x] 15.3 Run the design-reviewer with screenshots
    - Ask Dominic to run `npm run dev` himself if the app is not running. Invoke `design-reviewer` for screenshots of the empty search screen, a results page, the no results state, the too short hint and a business result, each in light and dark mode at 360 px and 1440 px. Use the demo data from task 11 if it was added; if page 2 or the signed in Back to home link cannot be reviewed live, say so and review them from code and markup tests
    - Fix every Critical and High finding in new commits; save the report and screenshots under `docs/reviews/04-design/`
    - _Requirements: 21.2, 21.3, 21.4_

  - [x] 15.4 Re-run all three reviewers after any fix until clean
    - If any fix was made for a Critical or High finding in tasks 15.1 to 15.3, re-run the privacy-reviewer, the security-reviewer and the design-reviewer, fix again and repeat until none has an open Critical or High finding. Run no reviewer after any other task
    - Then run `npm run typecheck`, `npm test`, `npm run lint` and `npm run build`; the advisors still show the Advisor_Baseline
    - Close-out, then `git push`
    - _Requirements: 19.1, 21.4_

- [ ] 16. Pull request
  - [x] 16.1 Open the pull request
    - Push `spec/04-search-directory` with every commit staged by path as in `git.md`; open a pull request into `main` titled `Spec 04: Search and the directory` with the headings **Summary**, **Spec** (link to `.kiro/specs/04-search-directory/`), **Tasks completed** (the checklist), **Database changes** (none: no migration, no policy or function change; advisors at 6 `anon` and 28 `authenticated` plus leaked password protection), **Tests** (every suite and its result, no property tests run, the signed in e2e skipped with its reason, any demo data skip), **Reviews** (privacy, security and design reports with screenshots) and **Notes** (decisions 014 to 016, the list of every new Swahili string with key and English text for Dominic's review and the open second native speaker check, the known limits of the requirements)
    - Use the `gh` CLI or the GitHub MCP tools; never push to `main`
    - _Requirements: 15.4, 21.5_

  - [~] 16.2 **Needs Dominic:** review and merge, then stop
    - Stop here. Tell Dominic the pull request is ready and ask him to review and merge it with a merge commit (not squash). Do not merge, do not start another spec and do not touch `main`
    - After he merges: delete the branch and update local `main`
    - _Requirements: 21.1, 21.5_

## Notes

- **Close-out for every task:**
  1. Run `npm run typecheck`, `npm test` and `npm run lint`; also `npm run build` when the task adds a route or changes a route list, and `npm run test:e2e` when it touches routes, the Proxy or a page. Every check must pass. After each task run only that task's test file, and run the whole set once in task 13.
  2. The build diary hook adds the `DEVLOG.md` entry for each completed task; check it is there and update `PROGRESS.md` with the current task, what changed, blockers and the next step. Commit both as `docs(kiro): log spec 04 task <n>`.
  3. Make the task's named commits, staging each path explicitly with `git add <paths>` and checking `git status` and `git diff --staged` first. One logical change per commit; every commit leaves the project building and its tests passing. Translations are always a separate `feat(i18n)` commit.
  4. Push `spec/04-search-directory` after each completed top level task.
  Never commit to `main`, never force push or amend pushed commits, never commit `.env` files.
- **One spec branch at a time.** This spec shares one hosted database with the others; do not start another spec until Dominic merges this one.
- **No migration.** If a real gap appears in `search_directory`, stop, describe it to Dominic and wait; a migration also needs a pgTAP test and would change the Property 9 situation (Req 16.5, 17.11).
- **No secret key.** Every Supabase client here is the session client. Nothing in this spec imports `src/lib/supabase/admin.ts` or adds a `NEXT_PUBLIC_` variable.
- **No property based tests.** Add no fast-check test, add no file to `tests/property/`, and never run `npm run test:property`. The design's four properties are covered by the example tests and the scan named in each task: Property 1 in tasks 2.2, 2.4 and 4.1; Property 2 in task 5.2; Property 3 in tasks 4.1, 7.1 and 9.1; Property 4 in tasks 2.3, 2.6 and 9.1.
- **Playwright.** Set `E2E_PORT` when port 3000 is busy. The e2e tests that need demo data skip with a recorded reason when the data is absent. Each e2e run that presses Search adds anonymous appearance counts to the demo profiles (NQ-6); no other test does.
- **Tests are required.** This spec has no optional test sub-tasks, so no task is marked with `*`.
- Tasks run in order, one at a time, because they share one hosted database, one branch, `en.ts`, `sw.ts`, `DEVLOG.md` and `PROGRESS.md`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2"] },
    { "id": 4, "tasks": ["2.3"] },
    { "id": 5, "tasks": ["2.4"] },
    { "id": 6, "tasks": ["2.5"] },
    { "id": 7, "tasks": ["2.6"] },
    { "id": 8, "tasks": ["2.7"] },
    { "id": 9, "tasks": ["2.8"] },
    { "id": 10, "tasks": ["2.9"] },
    { "id": 11, "tasks": ["3.1"] },
    { "id": 12, "tasks": ["4.1"] },
    { "id": 13, "tasks": ["4.2"] },
    { "id": 14, "tasks": ["5.1"] },
    { "id": 15, "tasks": ["5.2"] },
    { "id": 16, "tasks": ["5.3"] },
    { "id": 17, "tasks": ["5.4"] },
    { "id": 18, "tasks": ["6.1"] },
    { "id": 19, "tasks": ["6.2"] },
    { "id": 20, "tasks": ["7.1"] },
    { "id": 21, "tasks": ["7.2"] },
    { "id": 22, "tasks": ["7.3"] },
    { "id": 23, "tasks": ["8.1"] },
    { "id": 24, "tasks": ["9.1"] },
    { "id": 25, "tasks": ["10.1"] },
    { "id": 26, "tasks": ["10.2"] },
    { "id": 27, "tasks": ["11.1"] },
    { "id": 28, "tasks": ["12.1"] },
    { "id": 29, "tasks": ["13.1"] },
    { "id": 30, "tasks": ["14.1"] },
    { "id": 31, "tasks": ["14.2"] },
    { "id": 32, "tasks": ["15.1"] },
    { "id": 33, "tasks": ["15.2"] },
    { "id": 34, "tasks": ["15.3"] },
    { "id": 35, "tasks": ["15.4"] },
    { "id": 36, "tasks": ["16.1"] },
    { "id": 37, "tasks": ["16.2"] }
  ]
}
```
