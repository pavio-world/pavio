# Requirements Document

## Introduction

Spec 00 put the whole of search in the database: `search_directory` matches display name, handle, "what I do" tags, public bio, city and business category, tolerates typos with trigram matching, ranks by text relevance plus Search_Trust, and records search appearances. Specs 01 to 03 built the app shell, acting as, profile pages, relationships, circles and view as. Spec 04 builds the Yellow Pages half of Pavio on top of that one function: a public `/search` screen where a signed out visitor or a signed in profile types "nutritonist", presses Search, and gets a calm list of people and businesses, each linking to their page.

This spec adds no ranking, no matching and no visibility logic in TypeScript. The App validates input, calls `search_directory` once per submitted search, and renders exactly the rows that come back. Because every call records an appearance for every profile it returns, the App never searches on typing, on a timer, on prefetch or on page load without a submitted query.

This spec builds no vouches or Top 8 badge (Search_Trust is always 0 until vouches exist), no notifications (the "you appeared in search" notice is spec 07), no photos in results, no AI and no property based tests. It adds no migration unless a real gap is found, and then only after Dominic agrees.

Done means: signed out, I open `/search`, type "nutritonist", press Search and get matching profiles linking to `/[handle]`. I can narrow by people or businesses and by city, and page through results. Signed in, the same works and the database knows who is searching. Nothing private is revealed. The type check, unit tests, lint, build, Playwright suite and advisors pass, and the privacy, security and design reviews have no open Critical or High finding.

Sources of truth, in order: `.kiro/steering/product.md` and `privacy.md`, the other steering files, `AGENTS.md`, `docs/`, the Spec 00 requirements 16 and 24 and the `search_directory` section of the Spec 00 design, and the Spec 01, 02 and 03 requirements. Application facts come from `main` after spec 03 (pull request #6, merged). The branch `spec/04-search-directory` exists, was created from `main` at ba8970b, and carries the untracked brief `docs/kiro-prompts/04-search-directory.md`.

Dominic has settled decisions (a) to (m), listed in the Decisions section before the requirements. Every criterion that depends on one names its id in brackets, for example "(decision a)". The requirements below are 22, grouped in 8 areas.

## Glossary

- **App**: the Next.js application under `src/`.
- **Database**: the hosted Supabase Postgres project `pavio`.
- **Visitor**: any browser that opens `/search`, signed in or not.
- **Signed_Out_Visitor**, **Signed_In_User**, **Onboarded_User**, **Acting_Profile**, **Acting_As_Helper**: as in Spec 03. The Acting_As_Helper is `getActingContext()` in `src/features/acting-as/helper.ts`; it returns null for a Signed_Out_Visitor and for a Signed_In_User who is not onboarded.
- **Search_Function**: `public.search_directory(p_query, p_type, p_city, p_limit, p_offset, p_searcher)`. It is `security definer` and `volatile`, executable by `anon` and `authenticated`. It returns `profile_id, type, handle, display_name, bio, avatar_path, city, country, what_i_do, dot_colour, category, search_trust, rank`, has no total count, and records one Search_Appearance for each returned profile.
- **Search_Appearance**: the count the Search_Function adds for a returned profile (anonymous searcher: plus 1 on every call, NQ-6; signed in searcher: once per searcher, profile and Nairobi day).
- **Search_Page**: the new server rendered route `/search` in the `(public)` route group.
- **Search_Form**: the plain HTML `GET` form with the text box, the type control, the city control and the Search button.
- **Search_Params**: the URL query parameters `q`, `type`, `city` and `page`.
- **Raw_Query**: the `q` value as received. **Normalised_Query**: the Raw_Query after the Query_Normaliser.
- **Query_Normaliser**: the pure function that collapses each run of whitespace to one space, removes control characters, trims, and cuts the result to 100 code points. It does not lowercase, because the Search_Function does.
- **Minimum_Length**: 2 code points in the Normalised_Query after removing spaces. This is the Search_Function's own rule (Spec 00 Requirement 24.10), counted in characters, so an emoji counts as one.
- **Search_Params_Parser**: the pure function that turns the raw Search_Params into a Search_Request using Zod and never throws.
- **Search_Request**: the validated object `{ query, type, city, page }`, where `type` is `all`, `person` or `business`, `city` is a City_List value or null, and `page` is an integer from 1 to 50.
- **City_List**: the fixed, static list of city names in `src/config/`, offered by the city control (decision a).
- **Page_Size**: 20 rows (decision h). **Page_Cap**: page 50.
- **Search_Decision**: the pure function `shouldRunSearch(normalisedQuery, isPrefetch)` that returns true only when the Normalised_Query meets the Minimum_Length and the request is not a prefetch.
- **Prefetch_Request**: a request carrying the header `next-router-prefetch` or `purpose: prefetch`.
- **Search_Query_Module**: the one file under `src/features/search/` that calls the Search_Function. No other file calls it.
- **Pagination_Model**: the pure function that turns the Search_Request and the number of rows returned into the Previous and Next links and the paging state.
- **Result_Row**: one row returned by the Search_Function.
- **Result_Card**: the display component for one Result_Row. **Result_View_Model**: the pure function that turns a Result_Row into the plain props of a Result_Card.
- **Suggestions_Row**: the row of fixed example searches on the empty Search_Page. Each link has a label and a Suggestion_Query_Word. The label is the translated word from the String_Catalogue (for example "mwekezaji"). The Suggestion_Query_Word is the English word in the link target, in both Interface_Languages.
- **Suggestion_Query_Word**: one of the fixed English constants `nutritionist`, `plumber`, `investor`, `founder` and `cafe`, defined in code. It is not translated and is not read from the String_Catalogue.
- **Back_Home_Link**: the "Back to home" link on the Search_Page that leads to `/home`, shown to a Signed_In_User.
- **Search_Error_State**: the in-page translated message with a retry link shown when the Search_Function fails.
- **Server_Client**: `createClient()` in `src/lib/supabase/server.ts`, a session client (role `anon` when signed out).
- **Error_Map**: `mapDbError` in `src/lib/supabase/errors.ts`. **logDbError**: the logger in the same file that records a scope and an error code only.
- **String_Catalogue**: `src/config/strings/en.ts` and `src/config/strings/sw.ts`, read through `t()`. **Interface_Language**: `en` or `sw`.
- **Proxy**: `src/proxy.ts`. **Network_Only_List**: `NETWORK_ONLY_PREFIXES` in `src/lib/pwa/network-only.ts`. **Service_Worker**: the Serwist worker. **Robots_File**: `src/app/robots.ts`. **Sitemap_File**: `src/app/sitemap.ts`.
- **Entry_Point**: a place outside `/search` that leads to it: the Search navigation item, the landing page form, the `/home` form, and the links on the 404 page.
- **Advisor_Baseline**: the security advisor output of exactly 6 `anon` function warnings, 28 `authenticated` function warnings and the leaked password protection warning.
- **Unit_Suite**, **E2E_Suite**, **Property_Suite**: the Vitest unit project (`npm test`), Playwright (`npm run test:e2e`) and `tests/property/`.
- **Silence_Test**: the source scan test `src/features/search/silence.test.ts`, in the style of `src/features/view-as/silence.test.ts`.
- **Dominic_Steps**: the steps only Dominic can do (Requirement 22).

## Decisions

Dominic has settled every question below. The requirements follow these answers.

- **(a) City filter.** A fixed, static City_List in `src/config/` (a handful of major towns), offered through a native `select` with "Any city" first. It is not a datalist, not free text and not derived from data. Why: it works without JavaScript, and the Search_Function matches the city exactly (ignoring case), so free text would miss "Nbi". A profile whose stored city is typed differently is still found by the text query (city is a searched field) but not by the filter. Profile edit forms keep free text.
- **(b) Search_Trust.** Kept in the Result_View_Model, nothing rendered in this spec. If a later spec shows it, it shows only when greater than 0. Why: it is always 0 until vouches exist, and an always empty badge is dishonest.
- **(c) Indexable profile pages and the sitemap.** Profile pages stay `noindex` and out of the sitemap. The opt in goes to `docs/future-features.md`. Why: an opt in needs a per profile setting and a migration.
- **(d) A "show me in search" switch.** Not in this spec. It is recorded in `docs/future-features.md` and as a launch checklist item in `docs/LEGAL.md`. Dominic confirmed it can wait until after the 4 December 2026 submission. Pre-launch note: before real users are admitted, the privacy policy must say that people are findable in search (Kenya Data Protection Act, `docs/LEGAL.md`). This spec adds no code for it. Why: a switch needs a migration, a change to the Search_Function and a re-run of the Property 9 test.
- **(e) "Connected" badge on results.** No. Recorded in `docs/future-features.md`. Why: it needs a separate read of the searcher's own relationships.
- **(f) Search box on the landing page and `/home`.** Yes on both, as one input row with a Search button under the existing heading, a plain `GET` to `/search`. Why: it makes the demo moment "search for a nutritionist" one step shorter.
- **(g) Rate limit on anonymous searches.** No rate limit in code. NQ-6 is accepted. A Vercel firewall rate limit rule on `/search` (a dashboard setting, no code change) is the later option, and `docs/DEPLOYMENT.md` notes it as an option, not as done. Why: a Proxy limit needs a store and is not worth it.
- **(h) Page size.** Page_Size 20 and Page_Cap 50. A larger page number returns page 1. Why: it keeps every call inside the Search_Function's page rules.
- **(i) Next control without a total.** The App asks for exactly 20 rows and shows Next only when exactly 20 rows came back. Why: asking for 21 would record a Search_Appearance for a 21st profile the Visitor never sees.
- **(j) The brief file.** `docs/kiro-prompts/04-search-directory.md` is committed on its own as `docs(kiro): add spec 04 prompt`. Why: steering and prompt files are kept apart from application code (`git.md`).
- **(k) Filters without a query.** Filters or a page number without a query of the Minimum_Length show the too short hint. There is no browse mode. Why: the Search_Function returns nothing for a short query.
- **(l) Suggestions in Swahili.** The Suggestions_Row link text is the translated word, and the link target always carries the English Suggestion_Query_Word. Why: the demo tags are in English, and a Swahili word would find nothing.
- **(m) Signed in visitors on `/search`.** The route stays in `(public)`, so a Signed_In_User sees no app header there, as on `/[handle]` today. The Search_Page shows a Back_Home_Link to `/home` to a Signed_In_User only. Why: it gives a way back without moving the route.

## Requirements

### Area 1: The search screen

### Requirement 1: The search route and form

**User Story:** As a Visitor, I want a search screen that works on a cheap phone with little JavaScript, so that I can find a nutritionist in one step.

#### Acceptance Criteria

1. THE App SHALL serve the Search_Page at `/search` from the `(public)` route group, reachable by a Signed_Out_Visitor and a Signed_In_User.
2. THE Search_Page SHALL render on the server from the Search_Params, and THE Search_Form SHALL be a plain `GET` form to `/search` that works with client JavaScript turned off.
3. THE Search_Form SHALL contain a labelled text input with `type="search"`, `name="q"`, `enterkeyhint="search"` and `autocomplete="off"`, a type control with `name="type"`, a city control with `name="city"` that is a native `select` populated from the City_List (decision a), and a Search button with a touch target of at least 44 px.
4. THE Search_Form SHALL show the Normalised_Query as the value of the text input after a search, so that the Visitor can edit it.
5. THE App SHALL add no reserved handle and no migration for `/search`, because `search` is already a reserved handle (migration `20261125195133_create_lookup_tables.sql`) and `src/lib/supabase/reserved-handles.test.ts` passes for a top level `/search` route.
6. THE Search_Page SHALL render the results as a list, SHALL show a heading that states how many results this page shows without implying a total, and SHALL give every control a visible focus ring in brand blue that meets WCAG AA contrast in light and dark mode.
7. THE Search_Page SHALL fit a viewport 360 px wide with no horizontal scrolling.

### Requirement 2: A search runs only when the Visitor submits

**User Story:** As Dominic, I want a search to happen only on a deliberate submit, so that nobody's appearance count is inflated by typing, timers or prefetching.

#### Acceptance Criteria

1. THE Search_Page SHALL call the Search_Function only when the Search_Decision returns true.
2. WHEN the Search_Params hold no `q` value, THE Search_Page SHALL show the empty search screen and SHALL call no function of the Database.
3. IF the request is a Prefetch_Request, THEN THE Search_Page SHALL not call the Search_Function, whatever the Search_Params hold.
4. THE Search_Form SHALL have no client side handler that submits it or navigates to a search on input, change, key press, timer or mount.
5. THE App SHALL send no search from a client component, and the Search_Query_Module SHALL be imported by server code only.
6. THE App SHALL add no `loading.tsx` to the `/search` route, because without Cache Components Next.js 16 prefetches a dynamic route only down to a `loading` boundary.
7. THE App SHALL set `prefetch={false}` on every `Link` in the Search_Page and on every Entry_Point link whose href carries a query, including the Suggestions_Row, the Result_Card links and the Previous and Next links.
8. WHEN the Visitor presses the retry link of the Search_Error_State, THE App SHALL treat it as a fresh submit, SHALL re-read the current Search_Params, and SHALL re-evaluate the Search_Decision before it calls the Search_Function.
9. WHEN the Visitor presses the Previous or Next link, THE App SHALL treat it as a new submitted search built from the Search_Params of that link, and SHALL evaluate the Search_Decision before it calls the Search_Function.

### Requirement 3: Query validation and the minimum length

**User Story:** As a Visitor, I want a clear hint when my query is too short, so that I know why nothing came back.

#### Acceptance Criteria

1. THE Query_Normaliser SHALL collapse each run of whitespace (spaces, tabs and line breaks) to one space, remove control characters, trim both ends, and cut the result to 100 code points.
2. THE App SHALL pass the Normalised_Query, never the Raw_Query, to the Search_Function, so that the App and the Database count the same characters.
3. THE Search_Decision SHALL return false when the Normalised_Query has fewer than 2 code points after removing spaces, which is the rule the Search_Function applies before it checks the page (Spec 00 Requirement 24.10).
4. THE Query_Normaliser SHALL count each of the following as one character: a Swahili letter, any non ASCII letter, and an emoji.
5. WHEN the Normalised_Query is shorter than the Minimum_Length and the Raw_Query is not absent, THE Search_Page SHALL show a translated hint that asks for at least 2 characters, SHALL call no function of the Database, and SHALL show no results and no error.
6. WHEN the Search_Params hold a filter or a page but no query of the Minimum_Length, THE Search_Page SHALL show the same hint, SHALL call no function of the Database, and SHALL offer no browse mode (decision k).
7. THE Search_Params_Parser SHALL be a pure function with no database, network or React dependency, and SHALL return a Search_Request for every possible input without throwing.

### Requirement 4: Type and city filters

**User Story:** As a Visitor, I want to narrow results to people or businesses and to a city, so that I find the right plumber in the right town.

#### Acceptance Criteria

1. THE Search_Params_Parser SHALL accept `type` values `all`, `person` and `business`, and SHALL treat any other value or an absent value as `all`.
2. WHEN the type is `all`, THE Search_Query_Module SHALL pass a null `p_type`; otherwise THE Search_Query_Module SHALL pass `person` or `business`.
3. THE City_List SHALL be a fixed, static list in `src/config/`, and THE city control SHALL be a native `select`, populated from the City_List, whose first option is "Any city"; THE city control SHALL not be a datalist, a free text field or a list derived from data (decision a).
4. THE Search_Params_Parser SHALL accept a `city` value only when it equals a City_List value after trimming, SHALL cut it to 60 code points before comparing, and SHALL otherwise treat it as no city.
5. WHEN no city is chosen, THE Search_Query_Module SHALL pass a null `p_city`, and SHALL never pass an empty string, because the Search_Function matches an empty string to nothing.
6. THE Search_Form SHALL keep the chosen type and city selected after a search.
7. THE App SHALL leave the free text city fields of the profile edit forms unchanged.

### Requirement 5: Pagination

**User Story:** As a Visitor, I want to move through results page by page, so that a broad word does not give me one endless list.

#### Acceptance Criteria

1. THE Search_Params_Parser SHALL accept `page` only as an integer from 1 to 50 (the Page_Cap), and SHALL treat an absent, non numeric, fractional, zero, negative or larger value as page 1.
2. THE Search_Query_Module SHALL pass `p_limit` 20 and `p_offset` (page minus 1) times 20, so that every call stays inside the Search_Function's page rules (decision h).
3. THE Pagination_Model SHALL show a Next link only when exactly 20 rows came back and the page is below the Page_Cap, and SHALL show a Previous link whenever the page is above 1 (decision i).
4. THE Search_Query_Module SHALL ask for exactly 20 rows and SHALL not ask for 21 to detect a next page, so that no Search_Appearance is recorded for a profile the Visitor does not see.
5. WHEN a page above 1 returns no rows, THE Search_Page SHALL show a translated "no more results" line and a Previous link, and SHALL not show the no results state of the first page.
6. THE Previous and Next links SHALL keep the Normalised_Query, the type and the city.
7. IF the Search_Function raises `PT422` with message `search.bad_page`, THEN THE Error_Map SHALL map it to the translated key `search.error.badPage`, and THE Search_Page SHALL show that message as the Search_Error_State, even though validated input cannot trigger this error.
8. THE Pagination_Model SHALL be a pure function with no database, network or React dependency.
9. THE `page` values "an integer from 1 to 50" and "anything else" SHALL be the only two classes, and THE Search_Params_Parser SHALL return a Search_Request, and SHALL not throw or raise an error, in either class for every possible input.

### Requirement 6: Suggestions, empty and error states

**User Story:** As a Visitor who does not know what to type, I want example searches and kind messages, so that I never face a blank or hostile screen.

#### Acceptance Criteria

1. WHEN the Search_Params hold no `q` value, THE Search_Page SHALL show the Suggestions_Row with the five example searches nutritionist, plumber, investor, founder and cafe, each labelled in the Interface_Language.
2. THE Suggestions_Row SHALL render each example as a link whose text is the translated label and whose target is `/search?q=<Suggestion_Query_Word>`, with the English Suggestion_Query_Word in both Interface_Languages, and pressing one SHALL run a normal search (decision l).
3. THE App SHALL read the five suggestion labels from the String_Catalogue, SHALL define the five Suggestion_Query_Words as fixed English constants in code that are neither translated nor read from the String_Catalogue, and SHALL add no database function for popular tags.
4. WHEN a submitted search of the Minimum_Length returns no rows on page 1, THE Search_Page SHALL show a translated message that no one was found, a hint to check the spelling or try a broader word, and no blame.
5. IF the Search_Function returns an error other than `search.bad_page`, THEN THE Search_Page SHALL show the Search_Error_State with the translated generic error from the Error_Map and a retry link, and SHALL show no results and no database text.
6. THE Search_Page SHALL keep the Search_Form visible in every state, including the Search_Error_State.
7. WHEN a Visitor presses a Suggestions_Row link while the Interface_Language is Swahili, THE Search_Form SHALL show the English Suggestion_Query_Word as the value of the text input.

### Area 2: Results

### Requirement 7: Result cards

**User Story:** As a Visitor, I want each result to tell me who it is and what they do at a glance, so that I can pick the right page.

#### Acceptance Criteria

1. THE Result_View_Model SHALL produce for each Result_Row: the `/[handle]` link target, the initials and dot colour, the display name, the handle with an `@`, a translated type label (Person or Business), the "what I do" tags, the city, a bio excerpt and, for a business, the category.
2. THE Result_Card SHALL show initials on the dot colour through `src/components/initials-avatar.tsx`, marked decorative for assistive technology.
3. THE Result_View_Model SHALL cut the bio to an excerpt of a fixed length with an ellipsis, SHALL render the bio as plain text with no HTML, and SHALL omit any of tags, city, bio and category that is empty.
4. THE Result_Card SHALL not render `avatar_path`, `country`, `rank` or `search_trust`.
5. THE Result_Card SHALL link to `/<handle>` with `prefetch={false}`, and the whole card SHALL be reachable by keyboard with a visible focus ring.
6. THE Result_Card SHALL distinguish a person from a business by the translated type label and not by colour alone.
7. THE Result_View_Model SHALL be a pure function with no database, network or React dependency.

### Requirement 8: The exact rows, in order

**User Story:** As Dominic, I want the screen to show what the database returned and nothing else, so that visibility and ranking are decided in one place.

#### Acceptance Criteria

1. THE Search_Page SHALL render exactly the Result_Rows the Search_Function returned for the page, in the returned order, one Result_Card for each.
2. THE App SHALL not re-rank, filter, hide, deduplicate or add a Result_Row in TypeScript.
3. THE App SHALL contain no visibility rule for search in TypeScript; the Search_Function decides what is public.
4. THE Search_Page SHALL show no relationship (connected or following), no circle, no vouch text, no `audience` value and nothing about the Visitor's own relationship to a result, and no "Connected" badge (decision e).

### Requirement 9: Search_Trust

**User Story:** As Dominic, I want no badge that is always empty, so that the interface stays honest.

#### Acceptance Criteria

1. THE Result_View_Model SHALL carry `search_trust` as a number.
2. THE Result_Card SHALL render no Search_Trust value and no "trusted by" badge in this spec (decision b).
3. WHERE a later spec shows Search_Trust, THE Result_Card SHALL show it only when the value is greater than 0.

### Area 3: Who is searching

### Requirement 10: The searcher

**User Story:** As a Signed_In_User, I want my searches counted under my profile, so that appearance counts are correct and one person cannot inflate them.

#### Acceptance Criteria

1. THE Search_Page SHALL read the searcher on the server through the Acting_As_Helper, and SHALL pass the Acting_Profile id as `p_searcher`.
2. WHILE the Acting_Profile is a Business_Profile, THE Search_Page SHALL pass that Business_Profile id, so that the business searches as itself.
3. WHILE the Visitor is a Signed_Out_Visitor, or a Signed_In_User for whom the Acting_As_Helper returns no context, THE Search_Page SHALL pass a null `p_searcher` and SHALL search as `anon`.
4. THE Search_Page SHALL pass the Acting_Profile id as `p_searcher` only when the Acting_As_Helper returns a context and that id passes the shared Zod `uuidSchema`, and SHALL treat an invalid id as no searcher; a valid uuid is necessary but not sufficient.
5. THE App SHALL take no searcher id from the URL, a form field, a cookie value read directly or the client.
6. THE Search_Query_Module SHALL call the Search_Function through the Server_Client, and the App SHALL never call it with the Supabase secret key.
7. THE App SHALL not rely on the Search_Function ignoring a searcher the caller does not act as, because the App validates the searcher first.
8. IF the Acting_As_Helper returns no context (the Visitor is signed out, or signed in but not onboarded), THEN THE Search_Page SHALL use a null effective searcher and SHALL search anonymously, whatever any other input holds.

### Area 4: Entry points

### Requirement 11: Ways in

**User Story:** As a judge or a new user, I want to start a search in one tap from where I land, so that the demo moment "search for a nutritionist" is short.

#### Acceptance Criteria

1. THE Search navigation item in `src/app/(app)/layout.tsx`, today a placeholder without an `href`, SHALL become a `Link` to `/search` with `prefetch={false}` and SHALL appear in the signed in navigation only; a bare `/search` runs no search. Because the Search_Page renders under the `(public)` layout and not under the `(app)` layout that holds the navigation, the Search navigation item never shows as current, and THE App SHALL not promise `aria-current` on `/search`.
2. THE landing page `src/app/(public)/page.tsx` and `src/app/(app)/home/page.tsx` SHALL each show one input row with a Search button under the existing heading, submitted as a plain `GET` to `/search`, and the landing page SHALL stay calm (decision f).
3. THE `src/app/not-found.tsx` page SHALL always show a link to `/search`, whether or not a profile not found event happened (context only, not a condition: a missing or private profile calls `notFound()` and so renders the same page).
4. THE Entry_Point forms SHALL send no request until the Visitor submits.
5. WHEN a Signed_In_User opens the Search_Page, THE Search_Page SHALL show the Back_Home_Link to `/home` with `prefetch={false}` and a touch target of at least 44 px (decision m).
6. WHILE the Visitor is a Signed_Out_Visitor, THE Search_Page SHALL show no Back_Home_Link.
7. THE Search_Page SHALL decide whether to show the Back_Home_Link from the session information already read on the server for the request, and SHALL make no additional call to the Database for it.

### Area 5: Caching, crawling and abuse

### Requirement 12: Never cached, never prefetched

**User Story:** As Dominic, I want search responses never stored, so that a cached result page never hides a search that should have counted and never serves stale people.

#### Acceptance Criteria

1. THE Proxy SHALL send `Cache-Control: private, no-store` on every response for `/search`, for a Signed_In_User and for a Signed_Out_Visitor, because today the Proxy marks only app routes and signed in profile paths.
2. THE Network_Only_List SHALL include `/search`, so that the Service_Worker answers `/search` and any query on it from the network only, and a handle that merely starts with the letters `search` stays unaffected.
3. THE App SHALL not list `/search` in `src/app/sitemap.ts`.
4. THE Unit_Suite SHALL show that `isNetworkOnly` accepts `/search` and `/search/x`, and rejects a near miss such as `/searcher`.
5. THE Proxy SHALL keep skipping Prefetch_Requests through its matcher, and THE Search_Page SHALL still apply Requirement 2.3 in case a Prefetch_Request reaches it.

### Requirement 13: Not indexed

**User Story:** As Dominic, I want crawlers kept out of search results, so that bots do not inflate appearance counts or list result pages.

#### Acceptance Criteria

1. THE Search_Page SHALL carry the `robots` metadata value `noindex` and a static title that holds no query, city or profile name.
2. THE Robots_File SHALL disallow `/search` and `/search?`, and SHALL not block a handle that starts with the letters `search` (for example `/searcher`); the exact rule form is decided in the design.
3. THE Robots_File SHALL leave every existing disallow entry unchanged.

### Requirement 14: Abuse and the privacy of queries

**User Story:** As a Visitor, I want my searches kept private, so that what I look for is nobody's business.

#### Acceptance Criteria

1. THE App SHALL add no rate limit code in this spec, and SHALL accept that each anonymous search adds 1 to each returned profile (NQ-6), as a known, accepted property of the database design (decision g).
2. THE developer SHALL note in `docs/DEPLOYMENT.md` that a Vercel firewall rate limit rule on `/search` (a dashboard setting, no code change) is a later option and is not applied (decision g).
3. THE App SHALL write the Raw_Query, the Normalised_Query, the city and the searcher id to no log line, error message, response header, analytics event or third party.
4. IF the Search_Function returns an error, THEN THE Search_Query_Module SHALL call `logDbError` with a constant scope and SHALL log the error code only.
5. THE Search_Page SHALL echo the Normalised_Query only inside the Search_Form input and the results heading, as escaped text, and never in a title, a meta tag, an error message or a response header.
6. IF the query text, the city or the searcher id is found in a log line, an error message or a response header before merge, THEN THE Silence_Test SHALL fail, and a reviewer who finds it SHALL rate it Critical and SHALL block the pull request.
7. IF the query text, the city or the searcher id is found in production logs after launch, THEN THE developer SHALL tell Dominic at once, SHALL fix the code before any other work, and SHALL write the incident in `DEVLOG.md`.

### Area 6: English and Swahili

### Requirement 15: Translations

**User Story:** As a Kenyan user, I want search in English and Swahili, so that I can use it in my language.

#### Acceptance Criteria

1. THE App SHALL read every new interface string through `t()` with a flat quoted key present in both `en.ts` and `sw.ts`: the labels, the type and city options, the Suggestions_Row examples, the hints, the empty state, the "no more results" line, the Search_Error_State, the type labels, the Entry_Point texts and every new Error_Map key.
2. THE parity hook and the existing String_Catalogue unit test SHALL pass.
3. THE Swahili strings SHALL be natural Swahili for Kenyan readers, including the example searches, hints and empty state.
4. THE pull request SHALL list every new Swahili string with its key and English text for Dominic's review, and the second native speaker check of `docs/LEGAL.md` SHALL stay open for them.
5. THE Search_Page SHALL show text in the Interface_Language of the Visitor.
6. THE String_Catalogue SHALL hold every key in both `en.ts` and `sw.ts` at all times, as a catalogue wide invariant that does not depend on whether a string is read through `t()`.
7. THE String_Catalogue SHALL hold the key `search.backHome` in both `en.ts` (English "Back to home") and `sw.ts` (a natural Swahili text), and THE Back_Home_Link SHALL read its text through `t()` with that key.

### Area 7: Security and privacy baseline

### Requirement 16: Input, errors, secrets and migrations

**User Story:** As Dominic, I want the new route to keep the security baseline of the earlier specs, so that this spec adds a feature without adding risk.

#### Acceptance Criteria

1. THE App SHALL validate every Search_Param with Zod on the server before use, and the Search_Page SHALL show users only String_Catalogue messages for errors.
2. THE Search_Query_Module SHALL be the only code that calls `rpc("search_directory"`, and SHALL not use a cacheable `GET` rpc call.
3. THE Search_Page SHALL render no value the Search_Function did not return and SHALL read no table directly.
4. THE App SHALL add no `NEXT_PUBLIC_` variable, SHALL import `src/lib/supabase/admin.ts` in no file of this spec, and SHALL create every Supabase client from the Visitor's session.
5. THE App SHALL add no migration, and IF a real gap is found in the Search_Function, THEN THE developer SHALL describe it to Dominic before applying anything, SHALL add a pgTAP test with the migration, and SHALL follow the Migration_Workflow of `.kiro/steering/supabase.md`.
6. WHEN all tasks are done, THE security advisor SHALL show the Advisor_Baseline and nothing new.

### Area 8: Tests, documents, reviews and delivery

### Requirement 17: Unit tests

**User Story:** As Dominic, I want the pure logic proven by fast example based tests, so that the rules hold without property tests.

#### Acceptance Criteria

1. THE Unit_Suite SHALL test the Query_Normaliser for multiple spaces, tabs, line breaks, control characters, leading and trailing space, Swahili and other non ASCII letters, an emoji counted as one character, and a 100 code point cut.
2. THE Unit_Suite SHALL test the Minimum_Length for an empty string, one character, one character plus spaces, two characters, and a query that the Search_Function would ignore, and SHALL check the App's answer equals the database rule.
3. THE Unit_Suite SHALL test the Search_Params_Parser for `q`, `type` (valid, invalid, absent), `city` (in the City_List, not in it, empty, too long), `page` (valid, 0, negative, fractional, text, 51, absent) and the searcher id (valid uuid, invalid, absent).
4. THE Unit_Suite SHALL test the Pagination_Model for the first page, a full page, a short page, an empty later page, a bad page and the Page_Cap.
5. THE Unit_Suite SHALL test the Search_Decision: a short query returns false, a Prefetch_Request returns false, and a valid query returns true.
6. THE Unit_Suite SHALL test that the Error_Map maps `PT422 search.bad_page` to `search.error.badPage` and an unknown error to `error.generic`.
7. THE Unit_Suite SHALL test the Result_View_Model for a person, a business with a category, a row with no tags, no city and no bio, a long bio excerpt, and that `avatar_path`, `country` and `rank` are absent from the output.
8. THE Silence_Test SHALL scan only the files under `src/features/search/` and the `/search` route directory `src/app/(public)/search/`, and SHALL fail on any of: a `console` call that names a query or an error message, an import of the admin client, `rpc("search_directory"` outside the Search_Query_Module, an rpc call with `get: true`, a client component that imports the Search_Query_Module, and an `onChange`, `setTimeout`, `setInterval` or `useEffect` that submits or navigates the form, with no warn only mode.
12. THE Silence_Test forbidden patterns SHALL not apply to the shared or helper modules those files import; those modules (for example `mapDbError`, `logDbError` and `getActingContext`) are covered by their own existing tests and reviews.
9. THE Unit_Suite SHALL test that the page module reaches the Search_Query_Module only through the Search_Decision.
10. THE Unit_Suite SHALL include tests that `isNetworkOnly` accepts `/search` and rejects `/searcher`, that the Proxy marks `/search` `private, no-store` for a signed out and a signed in request, that the String_Catalogue key sets are identical, and that the new keys exist in both files.
13. THE Unit_Suite SHALL test that the Suggestions_Row has exactly the five Suggestion_Query_Words, that each link target is `/search?q=` plus that English word in both Interface_Languages, and that no Suggestion_Query_Word is read through `t()`.
11. THE developer SHALL add no fast-check test, SHALL add no file to `tests/property/`, and SHALL not run the Property_Suite in this spec, at Dominic's instruction; if a migration ever becomes necessary, Dominic is asked first because it would change the Property 9 situation.

### Requirement 18: End to end tests

**User Story:** As Dominic, I want a browser check of the route, its headers and the no search without submit rule.

#### Acceptance Criteria

1. THE E2E_Suite SHALL check that `/search` renders signed out in English and in Swahili, and that a typed value does not navigate or search until the form is submitted.
2. THE E2E_Suite SHALL check that a query of 1 character shows the hint and no results, and that a suggestions link carries `q` in its href.
3. THE E2E_Suite SHALL check that the `/search` response has a `Cache-Control` value containing `private` and `no-store`, that the page holds a `noindex` meta tag, that `robots.txt` disallows `/search`, that `sitemap.xml` holds no `/search`, and that no Service_Worker cache holds a `/search` entry after a visit.
4. WHERE the demo cast is present in the hosted Database, THE E2E_Suite SHALL check that a query with a typo such as "nutritonist" returns result cards that link to `/[handle]`; otherwise THE E2E_Suite SHALL skip that test and record the reason in `DEVLOG.md` and the pull request.
5. WHERE a seeded demo login can be used without exposing a secret, THE E2E_Suite SHALL cover a signed in search; otherwise THE developer SHALL record the skip and its reason, as in Specs 02 and 03.
6. THE E2E_Suite SHALL run at 360 px and 1440 px, and THE developer SHALL set `E2E_PORT` when port 3000 is busy.
7. THE E2E_Suite SHALL check that, in Swahili, every Suggestions_Row link text is the Swahili label and every link target holds the English Suggestion_Query_Word, and that the Search_Page shows no Back_Home_Link to a Signed_Out_Visitor.

### Requirement 19: Checks before the pull request

**User Story:** As Dominic, I want every standard check to pass.

#### Acceptance Criteria

1. WHEN all tasks are done, THE developer SHALL run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e` and the security and performance advisors, and all SHALL pass with the Advisor_Baseline unchanged.
2. THE developer SHALL leave no test data in the hosted Database, and each intermediate commit SHALL build and type check.
3. THE developer SHALL run `npm run test:e2e` and the other checks of criterion 1 once at the end, and SHALL run only the focused test file of a task after that task.

### Requirement 20: Documents

**User Story:** As Dominic, I want the docs to describe the new screen, so that a fresh session can continue.

#### Acceptance Criteria

1. THE developer SHALL update `PROGRESS.md` and `DEVLOG.md` after each task, and `AGENTS.md` only if a command changes.
2. THE developer SHALL update `docs/ARCHITECTURE.md` (route, feature folder, the one query module) and `docs/SECURITY.md` (the route, its caching, the no logging of queries, the Proxy rule).
3. THE developer SHALL update `docs/DATABASE.md` only if a migration is added, and SHALL update `docs/DEPLOYMENT.md` with the rate limit option of decision (g).
4. THE developer SHALL add decisions (c), (d) and (e) to `docs/future-features.md`, and SHALL add the search switch of (d) to the launch checklist in `docs/LEGAL.md`.
5. THE developer SHALL write decision records numbered from `docs/decisions/014`: submit only search and why, the Next rule without a total, and how Search_Trust is handled, each as its own file (records 012 and 013 already exist).
6. THE developer SHALL record in the `docs/LEGAL.md` launch checklist that the privacy policy must say people are findable in search before real users are admitted, as a pre-launch note with no code in this spec (decision d).

### Requirement 21: Reviews and pull request

**User Story:** As Dominic, I want the work reviewed and delivered as one readable pull request.

#### Acceptance Criteria

1. THE developer SHALL work only on `spec/04-search-directory`, SHALL commit nothing to `main`, and SHALL commit in atomic Conventional Commits staged by path, as in `git.md`.
2. WHEN all tasks are done, THE developer SHALL run the privacy-reviewer (what a result can reveal, that only public fields are rendered, that the searcher id comes from the server, that no query text is logged), the security-reviewer (the route, the parameters, the server code, the headers) and the design-reviewer.
3. THE design review SHALL cover screenshots of the empty search screen, a results page, the no results state, the too short hint and a business result, in light and dark mode, at phone and desktop widths.
4. THE developer SHALL fix every Critical and High finding and re-run the three reviewers until none is open.
5. THE developer SHALL push the branch after each task, open the pull request with the headings of `git.md` and the list of new Swahili strings, and stop for Dominic to merge.
6. THE developer SHALL commit the untracked brief `docs/kiro-prompts/04-search-directory.md` on its own as `docs(kiro): add spec 04 prompt` (decision j).

### Requirement 22: Dominic_Steps and demo data

**User Story:** As Dominic, I want to be asked before anything touches the hosted database.

#### Acceptance Criteria

1. THE developer SHALL use the existing cast in `supabase/seed/cast.ts` and SHALL ask Dominic before changing `supabase/seed/`, and SHALL run no seed against the hosted project without his approval.
2. THE cast holds 7 profiles only: Amina Wekesa (nutritionist, Nairobi), Brian Kamau (founder and angel investor, Nairobi), Zawadi Achieng (photographer, Mombasa), Otieno Ouma (plumber, Kisumu), Wanjiru Njeri (software engineer, Nakuru), Kahawa Corner (cafe, Nairobi) and Shamba Fresh Supplies (food supplier, Kisumu).
3. THE developer SHALL list for Dominic, as numbered steps, what the eye review needs and the cast lacks: a second cafe in a different city (for example Mombasa), a person who is an investor but not also the founder, and enough profiles (at least 21) that match one broad word so that a second page appears.
4. IF Dominic declines the extra data, THEN THE developer SHALL prove pagination by unit tests only and record the skipped eye review of page 2.
5. IF a signed in review needs a demo login, THEN THE developer SHALL stop and list the steps for Dominic, because the seeded emails cannot receive a magic link, and SHALL never invent, print or log a credential.
6. WHEN more than one Dominic_Step could block at the same review pass, THE developer SHALL surface them in this order: first the demo cast gaps (criterion 3), then the pagination data fallback (criterion 4), then the demo login question (criterion 5), and SHALL stop at the first step that needs Dominic before any later step.

## Known limits

- Changing language on a results page runs a server action, so Next.js re-renders the page and re-runs the search, adding another anonymous Search_Appearance for each result. A reload or Back on a `no-store` page also re-requests it. This follows from NQ-6 and is not fixed here.
- The hosting platform's own request logs may record `/search?q=` URLs. The App writes none, but the privacy policy should not promise that hosting logs hold no queries.
- Anyone can inflate an anonymous profile's appearance count by repeated searching until a rate limit exists (decision g).
- A profile whose stored city is typed differently from the City_List is found by the text query but not by the city filter.
- The Suggestions_Row searches English words in both Interface_Languages, so a Swahili Visitor who presses a suggestion sees an English word in the search box. This holds until people tag themselves in Swahili (decision l).

## Conflicts found between documents

1. **Advisor baseline.** The brief says 29 `authenticated` warnings. `AGENTS.md`, `docs/DATABASE.md` and `docs/SECURITY.md` say 28, and spec 03 added no migration. This spec uses 6 and 28.
2. **Property 9.** The brief says to run `search.property.test.ts` once. Dominic has since said no property tests, so no property file is run or added (Requirement 17.11).
3. **Decision numbers.** The brief names `012`. Records 012 and 013 exist, so this spec starts at 014.
4. **The Proxy does not mark `/search`.** It sets `private, no-store` for app routes and for signed in profile paths only, and `/search` matches the profile path pattern. A signed out `/search` gets no marker today (Requirement 12.1).
5. **Robots entries are prefix matches.** A plain `/search` entry would also block handles such as `searcher` (Requirement 13.2).
6. **No total count.** The Search_Function returns none, so Next needs the rule in decision (i).
