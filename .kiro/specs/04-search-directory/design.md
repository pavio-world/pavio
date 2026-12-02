# Design Document

## Overview

Spec 04 builds the Yellow Pages half of Pavio on top of one finished database function, `public.search_directory`. It adds:

- the Search_Page at `/search` in `(public)`: a plain `GET` Search_Form, a Suggestions_Row, a Back_Home_Link for a signed in Visitor, result cards, Previous and Next links, and the hint, empty and error states;
- pure logic around one call: Query_Normaliser, Search_Params_Parser, Search_Decision, Pagination_Model, Result_View_Model, and the argument builder;
- one server-only Search_Query_Module, the only file that calls `search_directory`;
- a shared `SearchBox` used by the landing page and `/home`, a real Search nav link, and a link on the 404 page;
- Proxy, robots, network-only and metadata rules so a search response is never cached, indexed or prefetched into a search.

There is **no migration and no pgTAP test** (Req 16.5). The database stays the only place that decides who is public, how rows rank and what an appearance counts. The App adds no ranking, no matching, no visibility rule, no secret key and no `NEXT_PUBLIC_` variable.

### Key design decisions

| Decision | Choice | Why |
|---|---|---|
| Form | Plain `GET` form to `/search`, server rendered, no client component anywhere in the feature. | Req 1.2, 2.4, 2.5. Works without JavaScript on a mid range phone. A scan test forbids `"use client"` in the feature. |
| One call per submit | `page.tsx` calls `runSearch` in exactly one place, behind `mode === "run"`. `runSearch` re-checks the Minimum_Length itself. | Req 2.1, 17.9. Two checks on the only path to the database. |
| Optional arguments | Omit `p_type`, `p_city` and `p_searcher` when empty instead of sending null. | The generated type is `p_city?: string`, not nullable (Data Models). The SQL defaults are null, so the effect equals Req 4.2 and 4.5. No cast. |
| Next link | Ask for exactly 20 rows. Show Next only when 20 came back and the page is below 50. | Decision (i), Req 5.3, 5.4. A 21st row would record an appearance for a profile nobody sees. |
| Card link | The display name is the one link. A `::after` layer stretches it over the whole card. | One link per card for screen readers, whole card as a 44 px target (Accessibility). |
| Filters | Native `select` for type and for city, city list from `src/config/cities.ts`. | Decision (a), Req 4.3. Works without JavaScript. |
| Errors | One new Error_Map row, `PT422 search.bad_page`. Everything else is `error.generic`. | Req 5.7, 6.5. |
| Logging | `logDbError("search.query", error)` logs scope and code only. | Req 14.3, 14.4. |
| Suggestions | The five query words are English constants in `src/features/search/suggestions.ts` (`SUGGESTION_WORDS`). The catalogue holds only the five labels. The link text is the translated label and the target is `/search?q=<word>`. | Decision (l), Req 6.2, 6.3. The demo tags are English, so a Swahili word would find nothing. |
| Back to home | A signed in Visitor sees a "Back to home" link to `/home` above the form. The page learns "signed in" from the session claims (`getClaims()`), not from a database function. | Decision (m), Req 11.5 to 11.7. Keeps the empty and hint states free of database calls (Req 2.2, 3.5). |

## Architecture

### Request flow for `/search`

```mermaid
flowchart TD
  A[GET /search?q=...] --> P{prefetch request?}
  P -- yes --> NP[proxy.ts skipped by matcher]
  NP --> G
  P -- no --> PX[proxy.ts: session, CSP, Cache-Control private no-store]
  PX --> G[page.tsx server component]
  G --> PA[await searchParams, headers, language, session claims]
  PA --> BH[Back_Home_Link shown when signed in]
  PA --> PR[parseSearchParams: Zod, never throws]
  PR --> M[searchMode request, isPrefetch]
  M -- empty --> E[form and Suggestions_Row]
  M -- hint --> H[form and too short hint]
  M -- run --> C[getActingContext then searcherIdOf]
  C --> Q[runSearch: shouldRunSearch again, then rpc search_directory]
  Q -- error --> ER[Search_Error_State and retry link]
  Q -- ok, 0 rows, page 1 --> NR[no results state]
  Q -- ok, rows --> L[ResultList, then paginate for Previous and Next]
```

The Proxy matcher already skips requests that carry `next-router-prefetch` or `purpose: prefetch`. Such a request can still reach the page, so the page guards on its own (Why no search runs without a submit).

### Layering

- `src/app/(public)/search/page.tsx`: reads, decides, renders. Calls nothing else of the database.
- `src/features/search/`: pure logic, one server-only query file, one server-only session claims reader, display components.
- `src/lib/supabase/errors.ts`: the Error_Map. `src/lib/validation.ts`: `uuidSchema`.
- Database: unchanged.

## Components and Interfaces

### Folder layout (every file this spec creates or changes)

```
src/
  app/
    (public)/search/page.tsx            NEW  Search_Page (server component, noindex, static title, renders BackHomeLink)
    (public)/page.tsx                   EDIT landing: SearchBox under the tagline
    (app)/home/page.tsx                 EDIT SearchBox under the heading
    (app)/layout.tsx                    EDIT Search nav item gets href "/search", prefetch false
    not-found.tsx                       EDIT link to /search
    robots.ts                           EDIT three disallow rules (+ robots.test.ts EDIT)
  proxy.ts                              EDIT isSearchPath, no-store for /search (+ proxy.test.ts EDIT)
  lib/pwa/network-only.ts               EDIT prefix "/search" (+ network-only.test.ts EDIT)
  lib/supabase/errors.ts                EDIT one row (+ errors.test.ts EDIT)
  config/
    cities.ts                           NEW  CITIES, ten Kenyan towns
    strings/en.ts, sw.ts                EDIT new search.* keys, same set in both
  features/search/
    types.ts                            NEW  SearchRow (nullable fields spelled out)
    normalise-query.ts                  NEW  normaliseQuery, MIN_LENGTH, hasMinLength (+ test)
    params.ts                           NEW  parseSearchParams, SearchRequest, PAGE_SIZE, PAGE_CAP (+ test)
    decision.ts                         NEW  shouldRunSearch, searchMode, isPrefetchRequest (+ test)
    pagination.ts                       NEW  paginate, searchHref (+ test)
    search-args.ts                      NEW  buildSearchArgs (+ test)
    searcher.ts                         NEW  searcherIdOf (+ test)
    signed-in.ts                        NEW  isSignedIn (pure) and readSignedIn (server only, claims only) (+ test)
    query.ts                            NEW  runSearch (server only) (+ test with a mocked client)
    result-view-model.ts                NEW  toResultCard, excerptOf (+ test)
    result-card.tsx, result-list.tsx    NEW  display (+ markup test)
    search-box.tsx, search-form.tsx     NEW  GET forms
    suggestions.ts                      NEW  SUGGESTION_WORDS (five English constants), suggestionHref; no imports (+ test)
    suggestions-row.tsx                 NEW  Suggestions_Row: translated label, English target (+ markup test)
    back-home-link.tsx                  NEW  Back_Home_Link, renders nothing unless signedIn (+ markup test)
    pager.tsx                           NEW  Previous and Next links
    silence.test.ts                     NEW  source scan (Req 17.8)
    entry-points.test.ts                NEW  Req 11 source checks
tests/e2e/search.spec.ts                NEW
docs/decisions/014, 015, 016            NEW
docs/ARCHITECTURE.md, SECURITY.md, DEPLOYMENT.md, future-features.md, LEGAL.md, PROGRESS.md, DEVLOG.md   EDIT
docs/kiro-prompts/04-search-directory.md  committed on its own first (decision j)
```

`/search` is a static segment, so it wins over `[handle]`. `search` is already a reserved handle, so no reserved handle change is needed and `reserved-handles.test.ts` still passes (Req 1.5).

### 1. From URL to call (Req 2, 3, 4, 5, 10, 16)

`page.tsx` in order:

```ts
const [raw, h, lang, signedIn] = await Promise.all([searchParams, headers(), getInterfaceLanguage(), readSignedIn()]);
const request = parseSearchParams(raw);
const mode = searchMode(request, isPrefetchRequest(h));        // "empty" | "hint" | "run"
const result = mode === "run" ? await runSearch(request, searcherIdOf(await getActingContext())) : null;
// the markup starts with <BackHomeLink signedIn={signedIn} lang={lang} />, above the form
```

`searchParams` is a Promise in Next 16, so it is awaited. `headers()` is read on the server in the page, so a client cannot influence it except by sending the headers, which only makes the page do less. `readSignedIn()` reads the session claims only (section 2). `getActingContext()` runs only inside the `run` branch, so the empty and hint screens call no database function (Req 2.2, 3.5).

**`normaliseQuery(raw: string): string`** (pure): replace each run of `\s` with one space, delete remaining `\p{Cc}` characters, trim, cut to 100 code points with `Array.from(s).slice(0, 100).join("")`, trim the end again. No lowercasing, because the function lowercases. `hasMinLength(q)` is `Array.from(q.replaceAll(" ", "")).length >= MIN_LENGTH` with `MIN_LENGTH = 2`. This is the SQL rule (`length(replace(v_query, ' ', '')) < 2`), counted in code points, so an emoji counts as one (Req 3.4).

**`parseSearchParams(raw): SearchRequest`** (pure, Zod 4, never throws). `raw` is `Record<string, string | string[] | undefined>`. A repeated parameter uses its first value.

```ts
export type SearchRequest = {
  query: string;                       // Normalised_Query
  type: "all" | "person" | "business";
  city: City | null;                   // one of CITIES, else null
  page: number;                        // integer 1 to 50
  touched: boolean;                    // any of q, type, city or page was in the URL
};
```

Each field is its own Zod schema with `.catch()`: `type` is `z.enum(["person","business"]).catch("all")`; `city` is trimmed, cut to 60 code points, accepted only on exact equality with a `CITIES` entry (Req 4.4); `page` is `z.string().regex(/^\d{1,3}$/)` mapped to a number and `.min(1).max(50)` with `.catch(1)`, so `0`, `-2`, `1.5`, `abc` and `51` all give page 1 (Req 5.1, 5.9). The object has no searcher field: a `searcher` or `p_searcher` parameter is dropped (Req 10.5).

**`shouldRunSearch(query, isPrefetch): boolean`** is `!isPrefetch && hasMinLength(query)` (Req 3.3, 2.3). **`searchMode(request, isPrefetch)`** returns `"run"` when `shouldRunSearch` is true. Otherwise it returns `"hint"` when `request.touched` and not a prefetch, else `"empty"`. A bare `/search` is `empty` (Req 2.2). `?q=a`, `?q=` and `?type=person` with no query are `hint` (Req 3.5, 3.6, decision k). `isPrefetchRequest(h)` is `h.has("next-router-prefetch") || h.get("purpose") === "prefetch"`.

**`buildSearchArgs(request, searcher)`** (pure, no `rpc` text in the file):

```ts
{ p_query: request.query, p_limit: PAGE_SIZE, p_offset: (request.page - 1) * PAGE_SIZE,
  ...(request.type !== "all" && { p_type: request.type }),
  ...(request.city && { p_city: request.city }),
  ...(searcher && { p_searcher: searcher }) }
```

A missing key is the function's default null (Req 4.2, 4.5). An empty string is never sent. `PAGE_SIZE = 20`, `PAGE_CAP = 50` (decision h).

**`runSearch(request, searcher): Promise<SearchResult>`** in `query.ts` (`server-only`):

```ts
export type SearchResult = { ok: true; rows: SearchRow[] } | { ok: false; kind: "badPage" | "generic" };
```

1. If `!shouldRunSearch(request.query, false)` return `{ ok: true, rows: [] }` without touching the database. This second check makes Property 1 true at the one place that can call the database.
2. `supabase = await createClient()` (session client, role `anon` when signed out; never the secret key, Req 10.6).
3. `await supabase.rpc("search_directory", buildSearchArgs(...))`. A default `rpc` is a `POST`; `get: true` is never used (Req 16.2).
4. On error: `logDbError("search.query", error)`, then `mapDbError(error)`. The result is `badPage` when it is the message row with key `search.error.badPage`, otherwise `generic`.

`errors.ts` gets `["PT422", "search.bad_page", { kind: "message", key: "search.error.badPage" }]`. The message is matched by substring, as for every other row.

### 2. Who is searching (Req 10)

`searcherIdOf(ctx)` (pure, `searcher.ts`): returns `ctx.acting.profileId` when `ctx` is non null and the id passes `uuidSchema`, else `null`. `ctx` is the result of `getActingContext()`, which reads the session through `my_profiles()` and the `pavio_acting` cookie through `pickActingProfile`. It returns:

| Visitor | `getActingContext()` | `p_searcher` |
|---|---|---|
| Signed out | `null` (`my_profiles` returns nothing) | omitted, anonymous |
| Signed in, not onboarded | `null` (no profile) | omitted, anonymous |
| Signed in, acting as a person | the person | the person's id |
| Signed in, acting as a business | the business | the business's id (Req 10.2) |

The id is never read from `searchParams`, a form field or a client value. The parser has no field for it, there is no client component, and the scan test forbids the string `p_searcher` outside `search-args.ts` (Req 10.5). The database also ignores a searcher the caller does not act as, but the App does not rely on it (Req 10.7). `shortcut: a signed out visitor still costs one my_profiles call; skip it when no sb- cookie exists if search latency matters.`

#### Knowing the Visitor is signed in, for the Back_Home_Link (Req 11.5 to 11.7)

The Back_Home_Link is shown on every state of the page (empty, hint, results, no results, error), so the page must know "signed in" on all of them. Three ways were weighed:

| Option | Database calls | Verdict |
|---|---|---|
| Show the link when `getActingContext()` returns a context | One `my_profiles` rpc, and it would have to run on the empty and hint screens too | Rejected. It breaks Req 2.2 and 3.5 (no database function on those screens) and Req 11.7 (no extra call), or else it shows the link only on result pages. |
| Show the link when `getOnboardingInfo()` returns `state === "onboarded"` | `my_profiles` and a `terms_acceptances` read | Rejected. Two reads, and the page does not read this today. |
| Show the link when the session claims hold a user id | None. `supabase.auth.getClaims()` verifies the token held in the session cookie. It is not a table, function or rpc call. | **Chosen.** The Proxy and `getOnboardingInfo()` already make the same call. |

`signed-in.ts` holds two things. `isSignedIn(claims)` is pure: it returns true only for a non empty string `sub`, for example `isSignedIn(data?.claims)`. `readSignedIn()` is server only: it creates the session client, calls `auth.getClaims()` once, and returns `isSignedIn(data?.claims)`. It calls no `rpc` and no `.from(`. A failed read gives `data` null and so `false`, which hides the link and nothing else.

A signed in Visitor who is not onboarded (no person profile, or terms not yet accepted) also sees the link. It leads to `/home`, whose layout sends that user to `/onboarding`, the one place they must go next. There is no loop: `/home` redirects to `/onboarding` only when the user is not onboarded, and `/onboarding` redirects to `/home` only when the user is onboarded, so the two conditions never both hold. The link never reaches a dead end or a second redirect. The searcher for such a Visitor is still `null`, as in the table above (Req 10.8): the link depends on the session, the searcher on the profile.

`BackHomeLink({ signedIn, lang })` returns `null` when `signedIn` is false. Otherwise it renders `<Link href="/home" prefetch={false} className="inline-flex min-h-11 items-center ...">` with the text `t(lang, "search.backHome")`. It is not shown to a Signed_Out_Visitor, and it makes no call of its own.

### 3. Rows to cards (Req 7, 8, 9)

`SearchRow` in `types.ts` is the generated row with the nullable fields spelled out: `bio`, `avatar_path`, `category`, `city` and `country` are `string | null`. The generated type says `string` for all of them. Assigning the generated rows to `SearchRow[]` needs no cast, because a non null value fits a nullable field.

**`toResultCard(row): ResultCardModel`** (pure):

| Field | Rule |
|---|---|
| `href` | `` `/${encodeURIComponent(row.handle)}` `` |
| `displayName`, `handle` (`@` added in markup), `dotColour` | copied |
| `typeKey` | `search.card.person` or `search.card.business` |
| `tags` and `moreTags` | first 5 of `what_i_do`, and the count of the rest, shown as `+N` |
| `meta` | `[category, city]` without empty parts, joined with ` · `, or `null` |
| `bio` | `excerptOf(row.bio)`: whitespace collapsed, trimmed, cut at 120 code points with `…`; `null` when blank |
| `searchTrust` | copied, rendered nowhere (decision b, Req 9) |

`avatar_path` (no photos until a later spec), `country` (not shown on cards), `rank` (an internal score) and the raw `search_trust` are never rendered (Req 7.4). `ResultCard` shows `InitialsAvatar` with the dot colour (the component already picks a readable text colour per dot). The bio is plain text in a `<p>` (React escapes it, `react/no-danger` is an error here).

**`ResultList({ rows, lang })`** is `rows.map(r => <ResultCard key={r.profile_id} .../>)` inside a `<ul>`. No sort, filter, reverse, dedupe or slice (Req 8.1, 8.2). The scan test forbids those calls in `result-list.tsx`.

### 4. Pagination (Req 5)

`paginate(request, rowCount): PageModel` (pure):

```ts
type PageModel = {
  state: "first" | "middle" | "last" | "beyond";
  prevHref: string | null;
  nextHref: string | null;
};
```

- `prevHref` is set when `page > 1`, to page `page - 1`.
- `nextHref` is set only when `rowCount === PAGE_SIZE` and `page < PAGE_CAP`.
- `state`: `beyond` when `page > 1` and `rowCount === 0` (the page shows `search.noMore` and Previous, Req 5.5); else `last` when there is no `nextHref`; else `first` when `page === 1`; else `middle`. A page 1 with no rows is `last` and the page shows the no results state instead.

`searchHref(request, page)` builds `/search?` with `URLSearchParams` in the order `q`, `type`, `city`, `page`, omitting `type=all`, a null city and `page=1`. Previous, Next, the retry link and the suggestions all use it, so the query, type and city are kept (Req 5.6). Pressing Next is a new `GET` and goes through the whole decision again (Req 2.9). The page cap holds because the parser turns 51 into 1 and `nextHref` is null on page 50.

Asking for 21 rows to learn whether a next page exists would record an appearance for a 21st profile the Visitor never sees. So the App asks for 20 and shows Next on a full page. When the total is an exact multiple of 20, Next leads to an empty page 2 with "no more results" and a Previous link. Decision 015 records this.

### 5. Why no search runs without a submit (Req 2)

| Path that could call the function | How it is closed |
|---|---|
| Typing, timers, mount | No client component in `src/features/search/` or the route. The scan fails on `"use client"`, `useEffect`, `setTimeout`, `setInterval`, `onChange`, `useRouter`, `requestSubmit` and `fetch(`. |
| Loading `/search` with no query | `searchMode` returns `empty`, and `runSearch` is not called. |
| Short query, filters only, page only | `searchMode` returns `hint`. `runSearch` also refuses a query under 2 code points. |
| Link prefetch | Every `<Link` in scanned files carries `prefetch={false}`, checked by the scan. The nav link, the 404 link and the landing and home forms are checked by `entry-points.test.ts`. A form is never prefetched. |
| Framework prefetch of a dynamic route | No `loading.tsx` under `/search`, so Next 16 has no boundary to prefetch down to (Req 2.6). If a prefetch request arrives anyway, `isPrefetchRequest` turns the mode into `empty`. |
| Retry, Previous, Next | Plain links, each a fresh request through the same decision (Req 2.8, 2.9). |
| Crawlers | `robots.txt`, `noindex`, no sitemap entry. |

**Known limits, not fixed here.** A language switch runs a Server Action, so Next re-renders the page and the search runs again. A reload or Back on a `no-store` page requests it again. Each repeat adds one anonymous appearance per returned profile (NQ-6). No rate limit is built (decision g).

### 6. Caching and crawling (Req 12, 13)

- **Proxy.** A pure `isSearchPath(pathname)` returns `pathname === "/search" || pathname.startsWith("/search/")`. The final condition becomes `isAppRoute(pathname) || isSearchPath(pathname) || (data?.claims && isProfilePath(pathname))`, setting `Cache-Control: private, no-store` for signed out and signed in visitors. `isProfilePath("/search")` is also true, because `search` fits the handle format. That only means a signed in visitor was already covered. The new check is what covers a signed out visitor, and it does not touch `/searchlight`, which is a handle. Prefetch requests skip the Proxy through the matcher and are not changed.
- **Network only.** `NETWORK_ONLY_PREFIXES` gets `"/search"`. The existing test is `pathname === p || startsWith(p + "/")`, so `/searcher` is not matched (Req 12.2, 12.4).
- **robots.** `robots.ts` adds `"/search$"`, `"/search?"` and `"/search/"`. Next writes each value as `Disallow: <value>` without change (`resolve-route-data.js` line 53). Google and Bing read `$` as end of path, so `/search$` blocks only the bare route. `/search?` blocks every query URL. `/search/` blocks sub paths. A plain `/search` would also block `/searchlight`, so it is not used. A crawler that ignores `$` reads `/search$` as a literal and leaves the bare route open, which runs no search and is harmless. The existing entries stay.
- **Sitemap.** Unchanged. A test asserts it holds no `/search`.
- **Metadata.** `export const metadata = { title: "Pavio", robots: { index: false, follow: false } }`. The title holds no query, city or name (Req 13.1, 14.5).

### 7. Entry points (Req 11)

**`SearchBox({ lang, defaultValue?, compact?, children? })`** (server component) is a `GET` form with `action="/search"` and `role="search"`: a label, an `Input` (`type="search"`, `name="q"`, `enterKeyHint="search"`, `autoComplete="off"`, `maxLength={100}`), a submit `Button`, and `children` (the filters) below. `compact` hides the label with `sr-only` and uses the `outline` button, so the landing page keeps one blue action, "Sign in". `SearchForm` is `SearchBox` plus the two selects. `SearchBox` has no handler and no state, so it sends nothing until the Visitor submits (Req 11.4).

- **Landing** (`(public)/page.tsx`): `<SearchBox compact lang />` between the tagline and the sign in button.
- **Home** (`(app)/home/page.tsx`): `<SearchBox compact lang />` under the `h1`.
- **Nav** (`(app)/layout.tsx`): the `nav.search` entry gets `href: "/search"` and `prefetch={false}`. `isCurrent` stays as it is, but `/search` renders under the `(public)` layout, which has no app navigation, so the Search item never shows as current and the design promises no `aria-current` there (Req 11.1). The answer to "how do I get back from search" is the Back_Home_Link below, not a current marker.
- **Back to home** (`/search` only): `BackHomeLink` sits first inside the page, above the heading and the form. It shows for a signed in Visitor only, decided by `readSignedIn()` (section 2). The `(public)` layout is unchanged.
- **Not found** (`not-found.tsx`): a second link, `Button asChild variant="outline"`, to `/search` with `prefetch={false}`, always shown.

### 8. Strings and the City_List (Req 15, 4)

`src/config/cities.ts`: `export const CITIES = ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Thika", "Malindi", "Kisii", "Nyeri", "Machakos"] as const;` Names are proper nouns and are not translated. The option value is the canonical spelling. The function compares `lower(p.city) = lower(btrim(p_city))`, so `Nairobi` matches a stored `nairobi` or `NAIROBI`. A stored `Nairobi ` with a trailing space is not matched, because the column is not trimmed (Known limit in the requirements). The first option of each select has the value `""`, so "everyone" and "any city" travel as an empty parameter that the parser maps to `all` and null.

**Suggestions (Req 6, decision l).** `suggestions.ts` has no imports and holds:

```ts
export const SUGGESTION_WORDS = ["nutritionist", "plumber", "investor", "founder", "cafe"] as const;
export type SuggestionWord = (typeof SUGGESTION_WORDS)[number];
export const suggestionHref = (word: SuggestionWord) => `/search?q=${word}`;
```

`suggestions-row.tsx` maps `SUGGESTION_WORDS` to links: the text is the catalogue label for that word (key `search.suggest.` plus the word, read through `t()`) and the `href` is `suggestionHref(word)`, with `prefetch={false}`. The label changes with the language and the target never does. A Swahili Visitor reads "mwekezaji", presses it, and the search box then holds "investor", because the demo tags are English. This stays until people tag themselves in Swahili (Known limit in the requirements).

The table adds 30 new keys, the same 30 in `en.ts` and `sw.ts`. The Swahili column is a draft, marked **needs Dominic's review**. There is no plural library: the count line is a label plus a number (`search.results.onPage` + `: 20`), the same method spec 03 used for its banner.

The five `search.suggest.*` keys hold labels only, the text a Visitor reads on the link. The five English query words are not catalogue keys. They are the constants `SUGGESTION_WORDS` in `src/features/search/suggestions.ts` and are never passed to `t()`.

| Key | English | Swahili (draft) |
|---|---|---|
| `search.title` | Search | Tafuta |
| `search.q.label` | Search people and businesses | Tafuta watu na biashara |
| `search.submit` | Search | Tafuta |
| `search.type.label` | Show | Onyesha |
| `search.type.all` | People and businesses | Watu na biashara |
| `search.type.person` | People | Watu |
| `search.type.business` | Businesses | Biashara |
| `search.city.label` | City | Jiji |
| `search.city.any` | Any city | Jiji lolote |
| `search.hint.short` | Type at least 2 characters to search. | Andika angalau herufi 2 ili kutafuta. |
| `search.suggestions.title` | Try searching for | Jaribu kutafuta |
| `search.suggest.nutritionist` | nutritionist | mtaalamu wa lishe |
| `search.suggest.plumber` | plumber | fundi bomba |
| `search.suggest.investor` | investor | mwekezaji |
| `search.suggest.founder` | founder | mwanzilishi |
| `search.suggest.cafe` | cafe | mkahawa |
| `search.results.for` | Results for | Matokeo ya |
| `search.results.onPage` | Results on this page | Matokeo kwenye ukurasa huu |
| `search.page` | Page | Ukurasa |
| `search.card.person` | Person | Mtu |
| `search.card.business` | Business | Biashara |
| `search.none.title` | No one found | Hakuna aliyepatikana |
| `search.none.body` | Check the spelling or try a broader word. | Angalia tahajia au jaribu neno pana zaidi. |
| `search.noMore` | No more results. | Hakuna matokeo zaidi. |
| `search.pager` | Pages of results | Kurasa za matokeo |
| `search.prev` | Previous | Iliyotangulia |
| `search.next` | Next | Inayofuata |
| `search.error.badPage` | That page of results is not available. Go back to the first page. | Ukurasa huo wa matokeo haupatikani. Rudi kwenye ukurasa wa kwanza. |
| `search.entry.notFound` | Search for someone | Tafuta mtu |
| `search.backHome` | Back to home | Rudi nyumbani |

Reused, not new: `error.generic`, `error.retry`, `nav.search`. Each suggestion link shows the label above and targets `/search?q=` plus the English word from `SUGGESTION_WORDS`, in both languages (Req 6.2, decision l). Both files get the same keys, and the existing parity test and hook cover it (Req 15.2, 15.6, 15.7).

### 9. Privacy and security checks (Req 8, 10, 13, 14, 16, 17)

| Rule | Mechanism | Check |
|---|---|---|
| Only public fields are rendered | `ResultCardModel` has no `avatar_path`, `country`, `rank` or trust field. No table is read. | `result-view-model.test.ts`, markup test, scan: no `.from(` in scope |
| Searcher from the server only | `searcherIdOf(getActingContext())`. | Property 4 |
| No query text, city or id in logs, errors, titles or headers | Scope and code only. Static title. | Property 3 |
| No secret key, no new env variable | Session client only. | Scan: no `supabase/admin`, no `NEXT_PUBLIC_` |
| No migration | None added. | Migration folder unchanged in the pull request |
| Only one caller of the function | `query.ts`. | Scan: `rpc("search_directory"` and `get: true` |
| The Back_Home_Link costs no database call | `readSignedIn()` reads session claims only. `getActingContext()` stays inside the `run` branch. | Scan: no `.rpc(` or `.from(` in `signed-in.ts` and `page.tsx`; `getActingContext(` only on a `mode === "run"` line |
| Suggestion words are never translated | `suggestions.ts` has no imports. | Scan: no `import` in `suggestions.ts`; `suggestions.test.ts` |

**`silence.test.ts`** scans only the non test files under `src/features/search/` and `src/app/(public)/search/`. Shared modules such as `mapDbError`, `logDbError` and `getActingContext` are outside the scan and covered by their own tests (Req 17.12). Each rule has a "fires on bad input" case and an "allows the legitimate code" case, as in spec 03. There is no warn only mode. It fails on:

- `"use client"`, `useEffect`, `setTimeout`, `setInterval`, `onChange`, `useRouter`, `requestSubmit`, `fetch(`, `sendBeacon`;
- an import of `supabase/admin`, any `NEXT_PUBLIC_`, any `.from(`;
- `rpc("search_directory"` in any file except `query.ts`, and `get: true` anywhere;
- `p_searcher` in any file except `search-args.ts`;
- a `console` call that mentions `query`, `city`, `request`, `searcher` or `.message`;
- a `<Link` tag with no `prefetch={false}`;
- `.sort(`, `.reverse(`, `.filter(`, `new Set(` in `result-list.tsx`;
- `page.tsx` without `index: false`, or with more than one `runSearch(` call, or a `runSearch(` call on a line without `mode === "run"`;
- `page.tsx` with a `getActingContext(` call on a line without `mode === "run"`, or with a `.rpc(` call;
- `signed-in.ts` with `.rpc(` or `.from(`;
- `page.tsx` without a `<BackHomeLink` that receives `signedIn`;
- an `import` line in `suggestions.ts`, or `t(` applied to a `SUGGESTION_WORDS` value in any scanned file.

**The privacy-reviewer is asked to confirm:** the rendered fields are the public ones the function returns; the searcher id comes from the server; no query text, city or id reaches a log, an error, a header or a title; appearances are recorded only for rows shown, on a submitted search; the function is called with the session client only.
**The security-reviewer is asked to confirm:** the route, Zod validation of every parameter, the headers, the robots rules, that no secret or `NEXT_PUBLIC_` value was added, and that the matcher and `isSearchPath` behave as described.

### 10. Accessibility and layout (Req 1.6, 1.7, 7.5, 7.6)

- **Form.** A visible label above the input on `/search`, and `sr-only` on the compact boxes. Selects have visible labels. Controls are `h-11` or `min-h-11` with the brand blue focus ring, as the existing `Input`, `Button` and picker. At 360 px the input and button share a row and the selects stack in one column (`grid-cols-1 sm:grid-cols-2`). Nothing sets a fixed width, so there is no horizontal scroll.
- **Results.** `<h2>` "Results for “query”" and a line "Results on this page: 20. Page 2". Then `<ul>` of `<li>` cards, each with an `<h3>` holding the one link. The link has an `after:absolute after:inset-0` layer, and the `<li>` is `relative`, so the whole card is one 44 px or larger target and a screen reader hears one link named with the display name. Focus shows as a brand blue ring on the card through `has-[a:focus-visible]:ring-2`. Long names and handles use `break-words` and `break-all`.
- **Back to home.** For a signed in Visitor, the Back_Home_Link is the first element inside the page content, above the `<h1>` and the form. It is a link with `min-h-11` (44 px), brand blue text (`link-on-dark` in dark mode, as the existing text links) and the brand blue focus ring. Focus order on `/search` is: language control, theme control (from the `(public)` layout), Back to home, the search input, the type select, the city select, the Search button, then the results (one link per card), then Previous and Next. A signed out Visitor has the same order without the Back to home step. The link's name is its visible text, so no extra `aria-label` is needed.
- **Type.** "Person" or "Business" is written in each card, not only implied by colour. The dot is decorative (`aria-hidden`).
- **Live regions.** None for results. A `GET` form loads a new page, and a screen reader starts at the new document. The error state uses `role="alert"`. The hint and empty states are plain paragraphs under the form.
- **Contrast and dark mode.** Only existing tokens: `bg-surface`, `bg-surface-subtle`, `text-muted-foreground`, `border`, `brand-blue`. They already meet AA in both modes. The design-reviewer checks light and dark at 360 and 1440 px.

## Data Models

No tables, columns, policies or functions change. The one object used:

`public.search_directory(p_query text, p_type profile_type default null, p_city text default null, p_limit integer default 20, p_offset integer default 0, p_searcher uuid default null)`. It is `security definer`, `volatile`, executable by `anon` and `authenticated`. It lowercases and collapses the query, returns nothing for under 2 characters, raises `PT422 search.bad_page` unless `p_limit` is 1 to 50 and `p_offset` is not negative, and records one appearance for each row of the page it returns.

**Generated types** (`src/lib/supabase/types.ts` line 1228): `Args` has `p_query: string` and optional `p_city?: string`, `p_limit?: number`, `p_offset?: number`, `p_searcher?: string`, `p_type?: profile_type`. None accepts null. So the builder omits a key instead of sending null, which needs no cast (spec 03 needed one for `view_as`). `Returns` types every field as non null. `bio`, `avatar_path`, `city`, `country` and `category` can be null, so `SearchRow` overrides them. Regenerating the types does not change this.

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

No fast-check test is written and no file is added to `tests/property/` (Req 17.11). The four properties below are real invariants. Each is proven by example-based Vitest tests over tables of chosen inputs, or by the source scan.

### Property 1: The database is called only for a submitted query of at least 2 code points

*For any* Raw_Query and any request, `runSearch` calls `search_directory` only when the Normalised_Query has at least 2 code points after removing spaces, and the page reaches `runSearch` only when `searchMode` returns `run`, which it never does for a Prefetch_Request or a missing, short or filter only query.

**Validates: Requirements 2.1, 2.2, 2.3, 3.3, 3.5, 3.6, 17.2, 17.5, 17.9**

*Tested by:* `normalise-query.test.ts` and `decision.test.ts` (tables: `""`, `"a"`, `"a  "`, `"😀"`, `"ab"`, `"é"`, tab and newline only, Swahili text, both prefetch headers); `query.test.ts` mocks `createClient` and asserts the `rpc` spy is never called for short input and is called once for `"ab"`; the scan checks the single guarded call site in `page.tsx`.

### Property 2: The page shows exactly the rows the function returned, in order

*For any* list of rows, including none, rows with null fields, repeated handles and 20 rows, `ResultList` renders one card for each row, in the same order, with nothing added, removed, merged or reordered, and `paginate` and the states never change that list.

**Validates: Requirements 7.1, 7.3, 7.4, 8.1, 8.2, 8.3, 8.4, 9.2**

*Tested by:* `result-card.test.ts` renders lists with `renderToStaticMarkup` and compares the order of `href`s with the input, checks the count of `<li>`, and checks that `avatar_path`, `country`, `rank` and the trust value never appear in the markup; the scan bans sort, filter, reverse and `Set` in `result-list.tsx`.

### Property 3: No query text, city or searcher id is logged, shown in an error, put in a title or sent in a header

*For any* query, city and searcher id, including a database error whose message contains them, the only console output is the scope and the error code, the `SearchResult` carries no text, the page title is static, and the response headers of `/search` contain none of them.

**Validates: Requirements 13.1, 14.3, 14.4, 14.5, 14.6, 6.5**

*Tested by:* `query.test.ts` makes the mocked `rpc` fail with a message holding the query, city and id, then asserts every `console.error` argument and the returned object contain none of them; `proxy.test.ts` runs `proxy()` for `/search?q=SECRETWORD&city=Nairobi` and checks no header value contains `SECRETWORD`; the scan bans `console` calls that mention query data; a test checks the `metadata` title is `"Pavio"`.

### Property 4: The searcher id is never read from the URL, a form or the client

*For any* `searchParams`, including `searcher`, `p_searcher`, `profile` and `user` keys with valid uuids, the parsed request has only `query`, `type`, `city`, `page` and `touched`. `p_searcher` in a call is either absent or the Acting_Profile id from `getActingContext()` that passes `uuidSchema`.

**Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5, 10.8**

*Tested by:* `params.test.ts` (hostile keys, exact key set); `searcher.test.ts` (null context, valid person, valid business, invalid id string); `search-args.test.ts` (key present only when a searcher is passed); the scan bans `p_searcher` outside `search-args.ts` and any `"use client"` file.

## Error Handling

| Situation | Behaviour |
|---|---|
| Invalid `type`, `city` or `page` | Falls back to `all`, no city, page 1. No error, no notice (Req 4.1, 4.4, 5.1). |
| No `q` and no other parameter | Empty screen with the form and the Suggestions_Row, no database call. |
| Query under 2 code points, or a filter or page only | Hint `search.hint.short`, no database call, no results (Req 3.5, 3.6). |
| Prefetch request | Treated as `empty`, no call. |
| `search_directory` fails, not `PT422` | `error.generic`, the form, and a retry link to the same URL. Scope and code logged, nothing else (Req 6.5, 14.4). |
| `PT422 search.bad_page` | `search.error.badPage` in the same state. Validated input cannot cause it (Req 5.7). |
| Signed out | Anonymous search, no `p_searcher`. Not an error. |
| Signed in, not onboarded | Searches as `anon`, like a signed out Visitor (Req 10.8). Sees the Back_Home_Link, which leads through `/home` to `/onboarding`, one hop and no loop. |
| Session claims cannot be read | `readSignedIn()` returns `false`: no Back_Home_Link, the search itself is unaffected. |
| Page 1 returns 0 rows | `search.none.title` and `search.none.body`, form visible, no blame (Req 6.4). |
| Page above 1 returns 0 rows | `search.noMore` and a Previous link, not the no results state (Req 5.5). |
| Beyond page 50 | The parser returns page 1 (Req 5.1). |
| Unexpected throw (for example the client cannot be created) | The existing `error.tsx` boundary. |

Raw database text is never shown. The form stays visible in every state (Req 6.6).

## Testing Strategy

Property-based testing is not used here, at Dominic's instruction. The four invariants above are checked by example tests and the scan. UI is checked by markup tests and Playwright. Component tests are `.test.ts` files using `renderToStaticMarkup(createElement(...))`, because the unit project includes only `src/**/*.test.ts`.

**Unit tests (Vitest, `npm test`)**

| File | Cases (Req 17) |
|---|---|
| `normalise-query.test.ts` | Multiple spaces, tab, line break, control characters, leading and trailing space, Swahili and other non ASCII letters, an emoji as one character, the 100 code point cut; `hasMinLength` for `""`, one character, one character plus spaces, two characters, and agreement with the SQL rule (17.1, 17.2) |
| `params.test.ts` | `q`, `type` valid, invalid and absent; `city` in the list, not in it, empty, longer than 60; `page` valid, 0, negative, fractional, text, 51, absent; repeated parameters; hostile searcher keys; `touched` (17.3) |
| `decision.test.ts` | `shouldRunSearch`, `searchMode` for every mode, `isPrefetchRequest` for both headers and neither (17.5) |
| `pagination.test.ts` | First page full and short, middle page, last page, empty page 2 (`beyond`), page 50 with 20 rows, `searchHref` keeps `q`, `type`, `city`, omits defaults and encodes `&`, `#` and spaces (17.4) |
| `search-args.test.ts`, `searcher.test.ts` | Keys omitted when empty, never `""`, offset maths, no searcher key by default |
| `query.test.ts` | Mocked client: short query makes no call; success returns rows; `PT422 search.bad_page` gives `badPage`; other error gives `generic`; console output holds no query data |
| `errors.test.ts` (edit) | New row maps to `search.error.badPage`; unknown error gives `error.generic` (17.6) |
| `result-view-model.test.ts` | Person, business with category, no tags, no city, no bio, long bio cut at 120 code points with an emoji at the cut, more than 5 tags, absent `avatar_path`, `country`, `rank` (17.7) |
| `result-card.test.ts` | Property 2 markup checks, type label text, one link per card, `prefetch` not prefetching (no `data-prefetch`), bio escaped |
| `suggestions.test.ts` | `SUGGESTION_WORDS` is exactly `nutritionist`, `plumber`, `investor`, `founder`, `cafe`, in that order. `SuggestionsRow` rendered in `en` and in `sw`: the link texts differ between the two languages for all five, the Swahili texts are the drafted labels, every `href` equals `/search?q=` plus the English word and is identical in both languages, and no Swahili label appears in any `href`. No `SUGGESTION_WORDS` value is a key of either catalogue (17.13) |
| `signed-in.test.ts` | `isSignedIn` is false for `null`, `undefined`, `{}` and `{ sub: "" }`, and true for `{ sub: "<uuid>" }` (11.5, 11.6) |
| `back-home-link.test.ts` | `BackHomeLink` with `signedIn` true renders one link to `/home`, with `min-h-11` and the text "Back to home" in `en` and "Rudi nyumbani" in `sw`. With `signedIn` false it renders an empty string, so no link and no text. The two catalogues both hold `search.backHome` (11.5, 11.6, 15.7) |
| `silence.test.ts`, `entry-points.test.ts` | Section 9 rules; the nav link, 404 link and the two boxes (17.8, 17.9, 11) |
| `proxy.test.ts`, `network-only.test.ts`, `robots.test.ts` (edit) | `isSearchPath` accepts `/search` and `/search/x`, rejects `/searcher` and `/searchlight`; signed out and signed in `/search` get `private, no-store`; `/search` and `/search/x` are network only, `/searcher` is not; robots lists exactly the three new rules and a small matcher in the test shows `/search`, `/search?q=a` and `/search/x` blocked and `/searchlight` and `/searcher` open; sitemap holds no `/search` (17.10, 12.4) |
| `i18n/index.test.ts` (existing) | Key sets identical, new keys non empty |

**Playwright (`tests/e2e/search.spec.ts`, 360 px and 1440 px).** Set `E2E_PORT` if 3000 is busy (Req 18.6).

1. `/search` renders signed out in English, then in Swahili after pressing the language button.
2. Typing into the box and waiting does not navigate and sends no request carrying `q=`. Pressing Enter does.
3. `/search?q=a` shows the hint and no results list.
4. In English, a suggestion link has `q=` and the English word in its `href`.
5. `/search?q=a` has `Cache-Control` with `private` and `no-store`, a `noindex` robots meta tag; `robots.txt` has `Disallow: /search$`; `sitemap.xml` has no `/search`; no Cache Storage entry has a `/search` path after the visit. These checks use `q=a` so no search runs and no appearance is recorded.
6. `/search?q=nutritonist` returns cards that link to `/[handle]`. If no card appears because the demo cast is not in the hosted database, the test skips and the reason goes in `DEVLOG.md` and the pull request (Req 18.4).

A signed in search flow is **skipped**: the seeded logins use `@demo.pavio.world` emails that cannot receive a magic link, and the secret key may not be used outside `supabase/seed/`. The reason is recorded as in specs 02 and 03 (Req 18.5). Test 6 and the press in test 7 run real anonymous searches, so each run adds appearances to the demo profiles (NQ-6). No other test does.

Two more checks (Req 18.7, 6.7):

7. In Swahili, each of the five suggestion links shows its Swahili label (mtaalamu wa lishe, fundi bomba, mwekezaji, mwanzilishi, mkahawa), and each `href` holds the English word (`q=nutritionist`, `q=plumber`, `q=investor`, `q=founder`, `q=cafe`). Reading the links runs no search. Pressing the "mwekezaji" link then opens `/search?q=investor` and the search box holds "investor". Only that press runs a search, and it skips with test 6 when the demo cast is absent.
8. A signed out Visitor on `/search` sees no link to `/home` (`a[href="/home"]` count is 0) and no "Back to home" or "Rudi nyumbani" text, in English and in Swahili.

**Checks (Req 19).** After each task, run only that task's test file. At the end, once: `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e`, then both advisors, which must show the Advisor_Baseline of 6 `anon` and 28 `authenticated` function warnings plus leaked password protection. No test leaves rows behind. The Property_Suite is not run. Then privacy-reviewer, security-reviewer and design-reviewer, with screenshots listed in Req 21.3.

### Decision records (Req 20.5)

- **`014-submit-only-search.md`**: why a search runs only on a submitted `GET`, the list of closed paths from section 5, the second guard in `runSearch`, no `loading.tsx`, `prefetch={false}`, and the accepted repeats (language switch, reload, Back).
- **`015-next-without-a-total.md`**: the function returns no total; the App asks for exactly 20 rows; Next shows on a full page; the empty page after an exact multiple of 20; why not 21 rows.
- **`016-search-trust-city-list-and-suggestions.md`**: Search_Trust kept in the view model and not rendered until vouches exist, then only when above 0; the fixed ten town list and its exact match limit; suggestions as five English constants in `suggestions.ts` that are the link target in both languages, with only the label translated; the Back_Home_Link decided from session claims and why the acting context and the onboarding state were not used.

## Notes for Dominic

1. **Demo data gaps (Req 22).** The cast has 7 profiles. For the eye review I need: a second cafe in another city (for example Mombasa), an investor who is not also the founder, and at least 21 profiles that match one broad word, so page 2 exists. I will ask before touching `supabase/seed/` or running any seed. If you decline, pagination is proven by unit tests only and page 2 is not reviewed by eye.
2. **The Search nav item never shows as current, and that is settled (decision m).** `/search` is a `(public)` page, so it uses the public layout, not the `(app)` layout that holds the nav. A signed in visitor on `/search` sees no app nav, and `aria-current` never fires. The answer is the "Back to home" link above the search form, shown to signed in visitors only. It is decided from the session claims, so it adds no database call and the empty screen still calls no database function. A signed in visitor who has not finished onboarding also sees it and lands on `/onboarding` through `/home`, with no loop. The Swahili text "Rudi nyumbani" is a draft for your review.
3. **Suggestions search English words in both languages, and that is settled (decision l).** The link text is the translated label (mtaalamu wa lishe, fundi bomba, mwekezaji, mwanzilishi, mkahawa). The target is always `/search?q=` plus the English word, kept as constants in `src/features/search/suggestions.ts`. The catalogue holds labels only. A Swahili visitor who presses "mwekezaji" sees "investor" in the search box, because the demo cast is tagged in English. This stays until people tag themselves in Swahili.
4. **Language switch re-runs the search** and adds an anonymous appearance for each result. A reload or Back does the same. This follows from NQ-6 and is not fixed here.
5. **NQ-6 count inflation.** Anyone can raise a profile's count by searching repeatedly. No rate limit is built (decision g). `docs/DEPLOYMENT.md` will note the Vercel firewall rule on `/search` as a later option, not applied.
6. **Arguments are omitted, not sent as null.** The generated types do not allow null for `p_type`, `p_city` or `p_searcher`. The SQL defaults are null, so the result is the same as Req 4.2 and 4.5.
7. **Left for later:** decision (c), indexable profile pages and sitemap entries, needs a per profile opt in and a migration. Decision (d), a "show me in search" switch, needs a migration, a change to the function and a re run of the Property 9 test. The privacy policy must say people are findable in search before real users are admitted (`docs/LEGAL.md`). Decision (e), a "Connected" badge, needs a separate read of the searcher's relationships. All three go to `docs/future-features.md`.
8. **Swahili strings need your review**: 30 new keys, in particular the five suggestion labels and "Rudi nyumbani". The list is in section 8, and the pull request repeats it with keys.
9. **One city per profile.** A profile whose stored city is typed differently from the list is found by the text query but not by the city filter.
