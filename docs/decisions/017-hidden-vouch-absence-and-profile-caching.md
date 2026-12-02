# 017: A hidden vouch is absent for everyone, and the profile page is never cached
Date: 2 December 2026
Spec: 05-vouches-top8 (Requirements 10.5, 10.6, 15.5)
## Context
A subject can hide a received vouch from their own page. The hide must stay silent: the author must not be able to tell. Two things touch this. The database decides which endorsements are listed, and the profile page now lists vouches by viewer, so a cached copy could show one viewer's rows to another.
## Decision
1. **What the database does.** `page_items` leaves a Hidden_Vouch (`hidden_by_subject = true`) out of the subject's `received` list for every viewer. That includes the author and the subject. The author still sees the vouch in their own Top 8 (the Top 8 is listed whether or not it is hidden) and in the Written tab of `/vouches`.
2. **Who can notice.** Only an author who goes to look. An author who saw their vouch in the subject's Endorsements and later no longer sees it can infer that it was hidden or removed. The product accepts this and makes no code change. The app shows no marker, no count and no message for it, and the author cannot read `hidden_by_subject` (the column is not granted) or `updated_at` (decision 022).
3. **Why it is accepted.** Dominic decided it (resolved question 12). The alternative is a page that lists a hidden vouch to its author only, which makes the database rule per viewer in a third way and is worse for silence.
4. **What removing it would need.** A different `page_items` rule that lists a hidden row to its author, a new migration, pgTAP tests, and a change to `can_view` or its wrapper review. Spec 05 does not touch policies, guards or functions, so this stays out.
5. **No other signal.** The app adds nothing else that reveals the flag. The note is in `docs/SECURITY.md` among the silence rules.
6. **Profile caching, before.** Only a signed in response for `/[handle]` was `Cache-Control: no-store`. A signed out response was unmarked.
7. **Profile caching, now.** Every non prefetch response for a profile path is `private, no-store`, signed in or not, because the page lists vouches by viewer. The page also has a prefetch guard (`isPrefetchRequest`): a link prefetch reads nothing, so `getPageRows` and `getVouchState` return empty and no vouch row is ever fetched or cached by a prefetch. Redirects for signed out requests to app routes carry `private, no-store` too. The proxy matcher keeps its existing prefetch exclusions.
## Consequences
- An author who saw the vouch and later no longer sees it can infer a hide or removal. The product accepts this. It is a known limit, listed in the requirements and `docs/SECURITY.md`.
- Static public pages whose path fits the handle shape (`/privacy`, `/terms`, `/offline`) now also send `private, no-store` when signed out. The service worker still precaches `/offline`.
- Profile pages cannot be served from a shared cache. That is the price of listing rows by viewer, and it matches the app's target of a server rendered page per request.
- A future change to the prefetch rules must keep the page level guard, because the proxy matcher is not the only line of defence.
