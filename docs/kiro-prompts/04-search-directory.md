# Prompt for Kiro: Spec 04, Search and the Directory

---

Create a feature spec named `04-search-directory` for Pavio. Read every file in `.kiro/steering/`, then `AGENTS.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/CODE_STYLE.md`, `docs/LEGAL.md`, `docs/future-features.md` and `docs/decisions/`. Then read the spec 00 requirements and design for the Search_Function (Requirements 16 and 24, and decisions NQ-2, NQ-4 and NQ-6), and the spec 01, 02 and 03 requirements and design, because this spec builds on all of them. `product.md` and `privacy.md` are the source of truth.

## Before you start

1. Confirm the spec 03 pull request (#6) is merged into `main` and that local `main` is up to date. If it is not merged, stop and tell me. Only one spec branch is open at a time (git.md).
2. Create the branch `spec/04-search-directory` from `main`.

## What this spec is

This is the Yellow Pages half of Pavio: a public directory where you find people and businesses by what they do (founders, nutritionists, plumbers, investors), something Instagram and TikTok cannot do. The database side is finished. `search_directory` already matches display name, handle, "what I do" tags, public bio, city and business category, tolerates typos with trigram matching, ranks by text relevance plus Search_Trust, and records search appearances. This spec builds the screens and server code around that one function. It adds no new ranking, no new matching and no visibility logic in TypeScript.

Done means: a signed out visitor opens `/search`, types "nutritonist" (with the typo), presses Search, and gets a calm list of matching people and businesses, each linking to their page. They can narrow by people or businesses and by city, and page through results. A signed in person gets the same, and the app tells the database who they are searching as, so appearances are counted correctly. Searching never reveals anything private. The type check, tests and the privacy, security and design reviews pass.

It builds no vouches or Top 8 (so Search_Trust stays at zero for now), no notifications (the "you appeared in search" notice is spec 07) and no AI features.

## Scope

**1. The search screen**

* A public route `/search` in `(public)`. Signed out visitors can search. `search` is already a reserved handle, so no reserved handles migration should be needed. Check and say so.
* A search form with a text box and a Search button. The query lives in the URL (`/search?q=...&type=...&city=...&page=...`) so a search can be shared and the back button works. Use a plain GET form where possible, and server rendering for the results, so it works on a mid range Android phone on mobile data with little JavaScript.
* **Search only runs when the person submits.** Never search as the person types, never search on a timer, and never on prefetch. Each call to `search_directory` records an appearance for every profile it returns, so a live search would inflate everyone's appearance counts. State this rule in the requirements and design, and test it.
* A query shorter than 2 non space characters returns no results and records nothing (spec 00 Req 24.10). Show a friendly translated hint instead of an empty page or an error. Apply the same trimming and the same minimum length in the app, so the app never calls the function for a query the database would ignore.
* Filters: people or businesses or both (`p_type`), and city (`p_city`). The function matches the city exactly, ignoring case, so a free text box would miss "Nairobi " or "Nbi". Raise how to offer city (see the questions below) and do not guess.
* Pagination: a page size of 20 (the function allows 1 to 50) and a Next and Previous control driven by `p_offset`. Validate page and size on the server. A bad page returns the first page, not an error, and the function's `search.bad_page` error is mapped to a friendly message through the Error_Map.
* A suggestions row on the empty search screen: a few translated example searches (for example nutritionist, plumber, investor, founder) that run a normal search when pressed. These are fixed strings in the string catalogues. Do not add a database function for popular tags.
* The empty state (no results) is a real state: a friendly translated message, a hint to check the spelling or try a broader word, and no blame.

**2. Results**

* Each result shows only what the function returns: a name, handle, the personal dot colour, "what I do" tags, city, a short bio excerpt, and for a business its category. For the photo, use initials on the dot colour, as on the profile page. Profile photos are a later spec.
* Each result links to `/[handle]`. A person profile and a business profile look different at a glance (a small translated type label), because people search for both.
* Search_Trust: the function returns it. Decide in the design whether and how to show it (raise it with me). Today it is always zero, because vouches do not exist yet, so do not build a "trusted by" badge that is always empty. If you show it, show it only when it is greater than zero.
* The result list never shows a relationship (connected, following), a circle, a vouch text or anything private. If I later want a "Connected" badge, that is a separate read of the searcher's own relationships. Raise it as a question and do not build it unless I say yes.
* Results are rendered from exactly the rows the function returns, in the order it returns them. Do not re rank, filter or hide rows in TypeScript.

**3. Who is searching**

* A signed out visitor calls the function with no searcher id, as `anon`.
* A signed in person passes the acting profile id as `p_searcher`, taken from the server side acting helper, never from the client. The function ignores a searcher id the caller does not act as and treats the search as anonymous, but do not rely on that. Validate on the server first. A business can search too, and then searches as that business.
* Nothing in the app may call `search_directory` with the secret key. It uses the session client, or the anon client when signed out.

**4. Entry points**

* The Search navigation placeholder in the signed in shell becomes a real link to `/search`.
* A search box on the public landing page and on `/home`, so the demo moment "search for a nutritionist" starts in one tap. It submits to `/search?q=...`. Raise whether the landing page gets it, and keep the landing page calm if so.
* The 404 page and the not found state for a profile link to search as a way forward.

**5. Caching, crawling and abuse**

* Search results are dynamic and each search records appearances, so they must never be served from a cache. Send `Cache-Control: private, no-store` on `/search`, add the route to `network-only.ts` so the service worker never caches it, and make sure nothing prefetches it. Next.js link prefetching must not run a search. Check how the framework behaves and say what you chose.
* `/search` is `noindex` and is disallowed in `robots.ts`, and it is not in the sitemap. A crawler fetching result pages would inflate appearance counts and add nothing useful to search engines.
* Anonymous searches each count once per returned profile (NQ-6), so someone could inflate a profile's count by searching repeatedly. This is a known, accepted property of the database design. Raise whether to add a basic rate limit now, and if so where (the proxy, the Vercel firewall or nowhere yet). Do not build one without my answer.
* Search queries can be sensitive. Do not log the query text, do not put it in error messages and do not send it to any analytics or third party. Log only an error name.
* Profile pages stay out of the sitemap and `noindex` for now. Raise whether this spec should change that (see the questions below).

**6. English and Swahili**

* Every string in English and Swahili with identical keys (the parity hook checks it). Natural Swahili, including the example searches, the hints and the empty state. List all new Swahili strings in the pull request so I can review them. The second native speaker check still applies before launch.

**7. Security and privacy baseline**

* Validate every input with Zod on the server: the query (trim, length cap, strip control characters), the type filter (an allowed value only), the city (length cap), the page and the searcher id. Generic error messages to users.
* No new `NEXT_PUBLIC_` variable. No secret key outside `admin.ts`.
* Do not add database migrations unless you find a real gap. If you do, tell me before applying it and add a pgTAP test with it. Spec 00 already tests the function. If you add anything to the function or to what a profile exposes, run the Property 9 test (search returns public fields only).

## Things only I can do

Write exact, numbered steps for each of these, then stop and ask me. Never invent a credential and never print one.

* To review the results by eye I need demo people and businesses with names, "what I do" tags, cities and categories. If the existing seed does not have enough variety (for example a nutritionist, a plumber, a founder, an investor and two cafes in different cities), list exactly what you need and ask me before you touch `supabase/seed/`. Do not run any seed against the hosted project without my approval.

## Tests

* Vitest unit tests: query normalisation and the minimum length (matching the database rule), the Zod schemas for the query, type, city, page and searcher id, the pagination maths (first page, last page, a bad page), the function that decides whether to call the database at all (a short query must not), the mapping of the `search.bad_page` error to a message, the result view model (a person, a business with a category, a result with no tags, no city), and the Search_Trust display rule if you show it. Keep the pure logic free of React.
* A test that proves the screen never triggers a search without a submitted form (no search on load of an empty query, no search from a prefetch route).
* pgTAP only for a migration you add. Property tests: spec 00 already proves Property 9 in `search.property.test.ts`. Run that one file once before the pull request. Run the others only if you change a policy or a function.
* Playwright smoke tests: `/search` renders signed out in English and Swahili, a query shorter than 2 characters shows the hint and no results, a query with results shows result cards with links to `/[handle]` (against the demo data if it is already in the hosted database, otherwise record the skip), `/search` carries `Cache-Control: private, no-store`, is `noindex`, is disallowed in `robots.txt` and is absent from the sitemap, and the service worker does not cache it. A signed in flow is optional; do it only with a seeded demo login that exposes no secrets, otherwise record the skip and why, as in specs 02 and 03.
* Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the Playwright suite, and the advisors. The advisor baseline is 6 `anon` and 29 `authenticated` function warnings plus leaked password protection, unless spec 03 changed it. Read `docs/DATABASE.md` and the spec 03 notes for the current number. Anything new is a finding.

## Documents to update at the end

* `AGENTS.md` commands, if any changed.
* `PROGRESS.md`, `DEVLOG.md` (the build diary hook does this per task).
* `docs/ARCHITECTURE.md` current state, `docs/SECURITY.md` for the new route, its caching and the no logging of queries, `docs/DATABASE.md` only if you added a migration.
* `docs/decisions/012-...md` for any meaningful choice (for example submit only search and why, or how Search_Trust is shown).

## Reviews and pull request

Before the pull request, run `privacy-reviewer` (what a result can reveal, that only public fields are rendered, that the searcher id comes from the server, that no query text is logged), `security-reviewer` (the new route, the query parameters and the server code), and `design-reviewer` (screenshots of the empty search screen, a results page, the no results state, the too short hint and a business result, light and dark, at a phone width and a desktop width). Fix every Critical and High finding. Follow git.md: atomic Conventional Commits staged by path, push the branch, open the pull request with the required headings, then stop. I review and merge.

## How I want the spec written

* Requirements in EARS format, grouped by the numbered areas above, each with acceptance criteria.
* Run Analyze Requirements and resolve ambiguities with me before the design. Raise at least these: how to offer the city filter (free text, a fixed list of Kenyan cities from config, or only cities that appear in the results), whether to show Search_Trust and when, whether profile pages should become indexable now and with what opt in, whether people need a "show me in search" switch (every profile is publicly searchable today and no such setting exists, which would need a migration and a change to the function), whether a "Connected" badge on results is wanted, whether the landing page gets a search box, whether to add a rate limit on anonymous searches, and the page size.
* Design: how a submitted form becomes a validated call to `search_directory`, how the searcher id is chosen on the server, how results become cards, how pagination is built from `limit` and `offset`, why no search runs without a submit, the caching and robots rules, and how the privacy rules are checked. Include correctness properties only where they are real invariants (for example: the app never calls the function with a query shorter than 2 characters; the screen renders exactly the rows the function returns and no others; no query text appears in a log line or error message).
* Tasks: small, ordered, each ending with passing checks. Order: branch, query and filter schemas and pure logic, the search page and form, results and pagination, entry points, caching and robots rules, translations, tests, documents, reviews, pull request. Mark the tasks that need me.
* Follow the build diary and commit rules in structure.md and git.md.
