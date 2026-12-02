# 014: A search runs only on a submitted GET
Date: 2 December 2026
Spec: 04-search-directory (Requirements 2, 3, 12, 16, 20.5)
## Context
Every search that returns rows records one anonymous appearance per profile shown, and those counts feed the notifications people come back for. A search that runs without the visitor asking, for example from a keystroke, a prefetch or a timer, would inflate those counts and would send half typed words to the database. The query text is also private to the visitor, so it must not travel through a client script.
## Decision
A search runs only when the visitor submits a `GET` form to `/search` (or follows a plain link that carries the query), and the query has at least 2 code points. Every other path is closed, and each closure is checked by a test.
1. **No client code.** The search folder and the route have no client component, no `useEffect`, timer, `onChange`, `useRouter`, `requestSubmit` or `fetch(`. `silence.test.ts` fails on any of them.
2. **One decision, two guards.** `searchMode` returns `empty`, `hint` or `run`. `runSearch` checks the same rule again and returns no rows without touching the database when the query is too short. The second guard sits at the only place that can call the function, so a mistake in the page cannot cause a call.
3. **Prefetch is closed three ways.** Every `<Link` in scanned files carries `prefetch={false}` (the scan checks it, and `entry-points.test.ts` checks the nav, 404, landing and home links). There is no `loading.tsx` under `/search`, so Next 16 has no boundary to prefetch down to. If a prefetch request arrives anyway, `isPrefetchRequest` turns the mode into `empty`.
4. **Plain links for paging and retry.** Previous, Next, retry and the suggestions are ordinary links, each a new `GET` that goes through the whole decision again.
5. **Crawlers.** `robots.txt`, `noindex` and no sitemap entry keep bots from submitting searches.
## Consequences
- Some repeats are accepted. A language switch runs a Server Action that re-renders the page, so the search runs again. A reload, or Back to a `no-store` page, requests it again. Each repeat adds one anonymous appearance per returned profile. Neither can be removed without caching results, and caching private search pages is worse.
- No rate limit is built. A Vercel firewall rule on `/search` is a later option (docs/DEPLOYMENT.md).
- The page shows no loading state of its own. The browser's own navigation indicator is the only feedback while a search runs.
- A new file in the search folder that adds a client handler or an unmarked `<Link` fails the scan before review. Fixing it means removing the handler, not editing the test.
- Typing never sends a request, so there is no search as you type. A change to that must edit this record first.
