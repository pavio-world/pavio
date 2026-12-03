# 029: Notification read state
Date: 3 December 2026
Spec: 07-notifications (Requirements 5, 19)
## Context
Notifications need a read state without a feed-like "seen on screen" model. Rendering a page, prefetching a link or following a GET must never change data.
## Decision
1. **Two ways to mark read.** "Mark all as read" (`markAllRead`) and opening one unread item (`openNotification`).
2. **One item is marked by a form submit.** An unread row is a `<form action={openNotification}>` with one submit button. It works without client JavaScript. Read rows are plain `<Link prefetch={false}>`.
3. **Nothing is marked on render, prefetch or GET.** No route handler marks anything.
4. **`openNotification` accepts a closed set of `to` paths:** the Own page, `/connections`, `/vouches?tab=received`, `/search`, and `/<handle>` where the handle passes the handle format. Anything else redirects to `/notifications`.
5. **Updates touch only unread rows** of the Acting_Profile and the six known types, so `read_at` never moves.
## Consequences
- If marking one item fails, the failure is logged (code only) and the redirect still happens. The item stays unread and counted. Blocking navigation on a bookkeeping failure would be worse. Mark all shows an error instead.
- `site.legal.privacyVersion` was bumped from 2026-12-01 to 2026-12-03 for the new profile visits line. Existing users accept the Privacy page again on their next visit.
