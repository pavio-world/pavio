# Prompt for Kiro: Spec 07, Notifications

---

Create a feature spec named `07-notifications` for Pavio. Read every file in `.kiro/steering/`, then `AGENTS.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/CODE_STYLE.md`, `docs/LEGAL.md`, `docs/future-features.md` and `docs/decisions/`. Then read spec 00 Requirement 15 (notifications) and Requirement 16 (profile views and search appearances), these migrations: `create_notifications`, `create_relationships` (the two notification triggers), `create_content_functions` (the vouch trigger), `create_profile_views`, `create_search` and `schedule_weekly_search_summary`, the pgTAP file `12_signals.test.sql`, and the spec 01 to 06 requirements and design. `product.md` and `privacy.md` are the source of truth.

## Before you start

Create the branch `spec/07-notifications` from `main`.

## What this spec is

Notifications are why people come back to Pavio, because there is no feed. The database side is finished (spec 00): the `notifications` table, six types, the triggers that create them, `record_profile_view` and the weekly search summary job. What is missing is the screens, the unread count, and the call that records a profile view. **Nothing in the app calls `record_profile_view` today, so "who viewed you" never happens.** This spec fixes that.

The six types: `connection_request`, `connection_accepted`, `new_follower`, `vouch_received`, `profile_viewed` and `weekly_search_appearances`. Add no new types.

It builds no email, web push or SMS, no realtime or polling, no stories, no new home page, no five button bottom bar, no AI features, groups, chat or Last.fm.

Done means: Brian opens Amina's page and sends a connection request. Amina sees an unread count, opens Notifications, sees that Brian viewed her page and asked to connect, accepts, and Brian sees that she accepted. A follow of the cafe appears only when acting as the cafe. A vouch appears with no vouch text. A weekly search summary reads correctly in English and Swahili. Reading marks items read and the count drops. Nobody can read or change another profile's notifications. The View as preview records nothing. The type check, tests and the privacy, security and design reviews pass.

## Scope

**1. The notifications screen**

* A route `/notifications` in `(app)`, for the **acting profile only**. The RLS policy allows every profile the login manages, so every query and update must also filter by the acting profile id, taken from the existing server helper.
* Newest first, with a fixed page size and a way to see older ones (decide how in the design, with no client JavaScript needed).
* Each row shows the actor (initials avatar and name), one translated sentence for its type, the date or relative time in the Nairobi time zone, and an unread marker that does not rely on colour alone.
* The sentence is built from the type and the actor in the app. Nothing stored in the database is shown as a ready made message.
* `data` holds a snapshot of the actor's handle and name from the moment it was created. Prefer the current public profile fields (see `getCardProfiles`) so a renamed handle does not give a broken link, with the snapshot as the fallback. Settle this in the design.
* Where each type leads: request and accepted to the actor's page or `/connections`, follower and viewer to the actor's page, vouch to the Received tab of `/vouches`, weekly summary to the owner's own page or `/search`. A target that no longer exists must not break the screen.
* A request that was cancelled, declined or already answered leaves its notification behind. The screen must not offer an action that cannot work. If you show Accept and Decline on the row, reuse the spec 02 server actions and read the current relationship first.
* A clear empty state, a loading state and a translated error state.

**2. Read state and the unread count**

* The recipient may only change `read_at` (that is the whole update grant). Set it on the server.
* Decide how items become read (on opening one, a "Mark all as read" button, or on opening the screen). It must not happen because a link was prefetched.
* Show the unread count for the acting profile in the signed in shell. Replace the "coming later" `nav.notifications` placeholder with a real link, in the main row and not inside More, and keep the header usable at 360 px with touch targets of at least 44 px. Give the count an accessible label, and cap the shown number (for example "9+").
* The count comes from one cheap count query. No polling. Say in the design when it refreshes, remembering that the shared layout may not render again on a client side navigation.

**3. Recording profile views**

* When a signed in, onboarded person opens another profile's page `/[handle]`, record one view as the acting profile through `record_profile_view`. The database already keeps one row per viewer, page and Nairobi day and creates one notification for it.
* Record nothing for signed out visitors, the owner's own page or any page the login manages, the View as preview, prefetch requests, a missing handle, search results, post pages (unless I decide otherwise) and error renders.
* A failure to record must never break or slow the page, and must never show the viewer an error. The database raises `profile_view.own_page` for managed pages; treat it as nothing to do. Log only an error name or code.
* A write during a page render is easy to get wrong. Choose where the call runs (for example after the response with `after()`, or a small server action), explain why, and test that one visit gives one call and a prefetch gives none.
* The existing view as silence test forbids `record_profile_view` there. Keep it passing.
* The viewer is named to the page owner. The product must say so honestly: add one plain line to the Privacy page in English and Swahili saying that signed in visits to a profile are visible to its owner, and update `docs/LEGAL.md`.

**4. Weekly search summary**

* Show the `weekly_search_appearances` row: the count and the week's dates from `data`, with correct singular and plural wording in both languages. It has no actor.
* Do not change the cron job or the function. Report whether the job exists and has run on the hosted project.

**5. Silence and privacy**

* Never show or fetch a vouch body, content text, file path, circle private name, member label or circle id for a notification. No join to `content_items`, `circles` or `circle_members`.
* A decline, a removal, a circle change, hiding a vouch and posting content create no notification. Do not add any.
* Missing data (a deleted actor, an unknown type) shows a neutral row or is left out, and never reveals that something was hidden.
* Never create, edit or delete notifications from the app apart from `read_at`. No secret key.
* Check for abuse by repetition: follow, unfollow and follow again, or request, cancel and request again, each create a new notification. Report what happens and ask me what to do. Do not add a migration for it without my approval.

**6. Caching, English and Swahili**

* `/notifications` sends `Cache-Control: private, no-store`, is added to `network-only.ts`, the signed out redirect and the robots disallow list. `notifications` is already a reserved handle; confirm it and make `reserved-handles.test.ts` pass.
* Every string in English and Swahili with identical keys. Natural Swahili, including the plural forms. List all new Swahili strings in the pull request for my review.
* Add no database migration unless you find a real gap. If you do, tell me before applying it and add a pgTAP test with it.

## Things only I can do

Write exact, numbered steps for each, then stop and ask me. Never invent a credential and never print one.

* To review by eye I need a notification of each of the six types for demo or test accounts. Say which already exist from the seed and how to create the rest. The weekly summary cannot be triggered from the app. Do not touch `supabase/seed/`, run a seed or call a private function against the hosted project without my approval.

## Tests

* Vitest: the view model for each of the six types, a deleted actor, an unknown type, bad or missing `data`, plurals in both languages, dates around midnight in Nairobi, the unread cap, the mark read actions (acting profile filter, bad ids), and every case in area 3 where a view must or must not be recorded.
* A silence test in the style of specs 02 to 06: no content or circle read in the notification code, no admin client, no `error.message` in logs, no `<Link>` without `prefetch={false}`.
* pgTAP: run `12_signals.test.sql` and `20_circle_silence.test.sql`. Add tests only for a migration. No property tests unless you change a policy or a function.
* Playwright: signed out `/notifications` redirects to sign in with `no-store`, and the service worker does not cache it. A signed in flow only with a login that exposes no secret, otherwise record the skip and why.
* Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the Playwright suite and the advisors. Anything new against the baseline in `docs/SECURITY.md` is a finding.

## Documents to update at the end

`PROGRESS.md`, `DEVLOG.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md` (the route, view recording, silence rules), `docs/LEGAL.md` (viewer visibility, and the retention gap for views and notifications), `docs/future-features.md` (email and push, a switch to browse without being seen, retention), `AGENTS.md` only if a command changed, and `docs/decisions/029-...md` onward for meaningful choices.

## Reviews and pull request

Run `privacy-reviewer` (what a notification reveals, view recording, acting profile filtering, caching), `security-reviewer` (the actions, ids from the client, the route) and `design-reviewer` (screenshots of the screen with all six types, read and unread, the empty state and the header count, light and dark, phone and desktop). Fix every Critical and High finding. Follow git.md: atomic Conventional Commits staged by path, push the branch, open the pull request with the required headings, then stop. I review and merge.

## How I want the spec written

* Requirements in EARS format, grouped by the areas above, with acceptance criteria.
* Run Analyze Requirements and resolve ambiguities with me before the design. Raise at least: when items become read; Accept and Decline on the row or a link to `/connections`; grouping several views into one row or one row each; whether the header should show a count for my other managed profiles; whether post pages count as views; whether a business acting profile records views under its own name; whether I want a switch to browse without being seen (it needs a migration); and repeated follows and requests.
* Design: the route and queries, the view model for each type, read state, the unread count and when it refreshes, where and how views are recorded, caching and silence checks. Include correctness properties only for real invariants (for example: only the acting profile's rows are shown; a prefetch or a preview never records a view).
* Tasks: small, ordered, each ending with passing checks. Order: branch, pure logic, queries, mark read actions, screen, header count and navigation, view recording, translations and the Privacy line, caching and routes, tests, documents, reviews, pull request. Mark the tasks that need me.
* The deadline is 4 December 2026, 2:00 pm Pacific (1:00 am 5 December, Nairobi), and stories, AI themes and the demo accounts are still to come. Keep this spec small. Say what can be cut first (inline Accept and Decline, grouping, older pages), and never cut view recording, the privacy checks or the reviews.
* Follow the build diary and commit rules in structure.md and git.md.
