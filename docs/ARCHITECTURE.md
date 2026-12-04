# Pavio: architecture

Stack, folders and working rules are in `.kiro/steering/tech.md` and `structure.md`. This file shows how the pieces fit and what you may depend on.

## Shape

There is no separate backend. The database is the backend and enforces privacy. Next.js renders pages and runs a few route handlers.

```
Browser (PWA, installable)
   |
   v
Next.js on Vercel
   |-- server components: public pages and signed in screens, read Supabase as the user
   |-- server actions: writes, call database functions as the user
   |-- route handlers: only AI, Last.fm, Open Graph images
   |
   v
Supabase
   |-- Postgres: tables, RLS, SQL functions (can_view, search, relationships)
   |-- Auth: magic link and Google
   |-- Storage: public-media, private-media
   |-- Realtime: stretch (chat)
```

## Request flows

- **Public page:** server component reads public data through the database functions. Signed out visitors see only public items.
- **Signed in page:** the client is created from the user's session, so RLS and `can_view` apply. "Acting as" selects which profile is performing the action.
- **AI theme:** route handler checks the daily and monthly limits in the database, calls the model, records usage, and returns a theme that is contrast checked before it is applied.
- **Visibility logic:** lives only in Postgres. Never re implement it in TypeScript.

## Approved libraries

The stack is in `tech.md`. Use it. Beyond it, these are already in the project: `pg`, `tsx`, `dotenv` and `fast-check`. Ask Dominic before adding anything else, and prefer no new dependency.

## Current state

The database layer, seed and tests exist, and the Next.js app foundation (spec 01) is built: tokens and fonts, English and Swahili strings, sign in, onboarding, the app shell and the PWA shell. Pages beyond the shell come from later specs.

- **Three Supabase clients** in `src/lib/supabase/`: `client.ts` (browser), `server.ts` (server components, actions and route handlers, built from the user's session cookie so RLS applies) and `admin.ts` (secret key, `server-only`, imported by nothing yet).
- **`src/proxy.ts`** refreshes the session with `getClaims()`, skips asset paths (`isAssetPath`), sets a per request CSP nonce and the security headers, marks `(app)` routes `Cache-Control: private, no-store`, and redirects signed out requests for `/home` and `/onboarding` to `/sign-in?next=...`. It also passes the path to the `(app)` layout in `x-pathname`, and that layout sends users without a profile to `/onboarding`.
- **Acting as:** `src/features/acting-as/helper.ts` reads `my_profiles()` and the `pavio_acting` cookie. The cookie is only a hint. An id that is not in `my_profiles()` falls back to the person profile. `switchActingProfile` validates the id on the server before writing the cookie.
- **Service worker:** `@serwist/turbopack`, served from `/serwist/sw.js`. It precaches only `.next/static`, `public/` and `/offline`. Every runtime rule is NetworkOnly, so no signed in route, `/auth`, `/sign-in`, `/api`, Supabase response or signed URL is ever cached. A new `(app)` route must be added to `src/lib/pwa/network-only.ts`.
- **Routes added by spec 02** (the profile and relationship screens):

| Route | Group | What it is |
|---|---|---|
| `/[handle]` | public | Public profile page for a person or business. Invalid or unknown handles call `notFound()`. Noindex |
| `/connections` | app | Requests for you, requests you sent, connections, followers and following |
| `/circles` | app | List and create circles |
| `/circles/[id]` | app | Rename, member label switch, members, delete |
| `/business/new` | app | Create a business page through `create_business` |
| `/business/edit` | app | Edit the business page being acted as |
| `/edit` | app | Edit your person page (a business is redirected to `/business/edit`) |

- **Route added by spec 03:**

| Route | Group | What it is |
|---|---|---|
| `/view-as` | app | Owner only preview of the acting profile's own page as a stranger, connection, circle member or follower. One `view_as` call per render. Read only and silent. Noindex |

- **Route added by spec 04:**
| Route | Group | What it is |
|---|---|---|
| `/search` | public | Search and directory. A plain `GET` form; a search runs on the server only when the form is submitted with a query of the minimum length. Reachable signed out or signed in. Noindex |
- **`src/features/search/`:** pure logic (`normalise-query.ts`, `params.ts`, `search-args.ts`, `pagination.ts`, `decision.ts`, `result-view-model.ts`, `suggestions.ts`), components (`search-box.tsx`, `search-form.tsx`, `result-list.tsx`, `result-card.tsx`, `pager.tsx`, `suggestions-row.tsx`, `back-home-link.tsx`) and the one query module `query.ts`. `runSearch` in `query.ts` is the only code that calls the database `search_profiles` function, and it uses the session client, so the function's own rules decide what a result can show. The page renders only the public fields the function returns.
- **Feature folders** in `src/features/`: `relationships` (button state, queries, actions, request lists), `circles` (schemas, queries, actions, forms; never imported by public code), `business` (schema, actions, form), `profiles` (public profile, `ProfileHeader`, queries, person edit, handle helpers) and `view-as` (viewer options and validation, row grouping, picker, banner, disabled relationship button, section list).
- **Section_Registry** (`src/features/view-as/registry.ts`): the `RENDERERS` map from a section key to a renderer, and `lookupRenderer`, which returns the Generic_Card for any key without a renderer. Spec 05 registered the first two renderers, `top8` (`Top8Card`) and `received` (`EndorsementCard`); every other key still gets the Generic_Card. Later specs (writing, gallery, status, stories) plug in by adding a renderer here, so the preview and the real page show the same thing.
- **Routes added by spec 05** (vouches and the Top 8, no new table):

| Route | Group | What it is |
|---|---|---|
| `/vouches` | app | Two native link tabs. Written: your vouches with Feature, Remove from Top 8 and Move up or down, saved as one `set_top8` call. Received: vouches about you, with Hide and Show |
| `/vouches/new` | app | Write a vouch about a profile (`?to=<handle>` pre selects the subject) |
| `/vouches/[id]/edit` | app | Edit the text or audience of your own vouch, or delete it |

- **`src/features/vouches/`:** `queries.ts` (Vouch_Queries: `getWrittenVouches`, `getFeaturedIds`, `getVouchForEdit`, `findMyVouchAbout`, `getVouchAudience`, `getReceivedVouches`, `getVouchState`; granted columns only), `actions.ts` (Vouch_Actions: `createVouch`, `updateVouch`, `deleteVouch`, `saveTop8`, `setVouchHidden`; each checks the acting profile and calls the database), pure logic (`button-state.ts` for the Vouch_Button, `top8-logic.ts` for reorder and the cap of 8, `view-models.ts`, `schema.ts`), and components (`vouch-form.tsx`, `vouch-button.tsx`, `written-list.tsx`, `received-list.tsx`, `top8-card.tsx`, `endorsement-card.tsx`, `owner-prompt.tsx`). Nothing in it imports `features/circles`.
- **Profile page rows:** `[handle]/page.tsx` calls `page_items` once per render through `getPageRows` in `src/features/profiles/page-rows.ts`, the only caller of that function. With `{ prefetch: true }` it reads nothing. `getCardProfiles` (`profiles/card-profiles.ts`) then reads the public columns (`id, handle, display_name, dot_colour`) of every author and subject on the page in one query, and a failed read gives placeholder names instead of an error.
- **Shared `SectionList`** (`features/view-as/section-list.tsx`): both `/[handle]` and `/view-as` render their rows through it, so the preview and the real page cannot drift. The preview shows at most 6 cards per section (a Spec 03 change); its card links go to `/<handle>` as navigation only.
- **Search:** result cards show a "Vouched for by N people" trust line from the `search_trust` value `search_profiles` already returns (no new query).
- **Routes added by spec 06** (writing, gallery and the Update; no new table):

| Route | Group | What it is |
|---|---|---|
| `/write`, `/write/[id]` | app | Write a post, or edit and delete one of yours. Title, body, optional cover. No audience control: writing is always public |
| `/p/[id]` | public | One post. A missing id, a non writing id and a bad id give the same 404. Noindex |
| `/gallery` | app | Your photos, newest first (24 per page): upload, caption, audience, delete |
| `/edit` and `/business/edit` | app | Gain the Update control (`#update`): text, emoji, place, photo, audience, expiry preset |
| `/[handle]?tab=` | public | Now four link tabs (About, Blog, Gallery, Stories) through `ProfileSections`. An unknown `tab` shows About. `all=1` lists up to 60 photos |

- **`src/features/content/`:** `schema.ts` (Zod), `expiry.ts` and `update-logic.ts` (pure), `image.ts` (limits, byte sniffing), `image-pipeline.ts` (server only, `sharp`), `storage.ts` (upload, remove, sign), `queries.ts` (the only reader of `content_items`: the owner's own posts, photos and Update), `actions.ts` (Content_Actions), `view-models.ts`, and components (`post-form`, `photo-list`, `update-control`, `audience-fields`, `upload-form`, `client-resize`, `post-card`, `photo-tile`, `photo-tile-dialog`, `update-card`).
- **Three renderers** registered in `RENDERERS`: `writing` (`PostCard`), `gallery` (`PhotoTile`) and `status` (`UpdateCard`). `groupRows` gained matching groups, and `SectionList` the three section keys. Stories stay on the Generic_Card. Both `/[handle]` and `/view-as` go through the same `ProfileSections`, so the preview cannot drift.
- **Upload path:** the browser downscales (`client-resize.ts`, at most 3.5 MB), a server action receives the file (body limit 4 MB in `next.config.ts`), `sniffImage` checks the signature bytes, `processImage` re-encodes with `sharp` (auto rotate, resize inside the target edge, WebP quality 82, no metadata), and `uploadImage` stores it under `<profile id>/<kind>/<uuid>.webp` with the user's session client. The row is then written through `create_content_item`. If the row fails, the new file is removed. An old file is removed only after the new row is saved.
- **Signed URL path:** public items (covers, public photos) use the public URL. Private photos and Update photos are signed once per page render: `getPageRows` returns the rows `can_view` allowed, `pathsToSign` picks only `gallery` and `status` rows with a three part path, and `signPageMedia` makes one `createSignedUrls(paths, 300)` call (300 seconds). A failure gives `null`, shown as a placeholder. Private images use plain `<img>` or `unoptimized`, never `/_next/image`.
- **Reserved words:** `write` and `gallery` (migration `20261202221638`, 36 words in total).
- **Reserved word:** `vouches` (migration `20261202134453`), so no handle can shadow the route.
- **Reserved words:** a top level route needs a word in `reserved_handles` only if its name matches the handle format `^[a-z][a-z0-9_]{2,29}$`. A name with a hyphen, such as `view-as`, can never be a handle, so it needs no reserved word. A unit test checks this.

- **Route added by spec 07** (notifications, no new table, no migration):
| Route | Group | What it is |
|---|---|---|
| `/notifications` | app | The acting profile's notifications, newest first, 20 per page with an "Older" link (keyset Cursor from `created_at` and `id`). Opening an unread row or pressing Mark all as read sets `read_at`. Noindex, `private, no-store`, network only |
- **`src/features/notifications/`:** pure logic (`constants.ts`, `cursor.ts`, `format.ts`, `view-model.ts`), `queries.ts` (the only reader of `notifications`: `listNotifications`, `getUnreadCount`, both filtered by the Acting_Profile and the six known types), `load-page.ts`, `actions.ts` (`markAllRead`, `openNotification`), `record-view.ts` (`shouldRecordView`, `recordView`) and components (`notification-row.tsx`, `mark-all-button.tsx`). Unknown types are left out. A row is built from the type and the actor's current public card, with the stored snapshot as fallback; no vouch text, circle word or other private field is ever shown.
- **View recording:** `src/app/(public)/[handle]/page.tsx` calls `shouldRecordView` and, when it returns a viewer, creates the user's Supabase client during render and runs `after(() => recordView(...))`. The call goes to the database function `record_profile_view` after the response is sent, so the page is not slowed. `recordView` never throws and logs error codes only. Decision 030.
- **Count in the shell:** `src/app/(app)/layout.tsx` calls `getUnreadCount` for the Acting_Profile and shows `badgeOf(n)` ("9+" above 9) next to Notifications in the main navigation, with a screen reader label. It reads at most 10 rows. A failed count shows no badge and never fails the layout. After a client side navigation the count can be stale until the next layout render; `markAllRead`, `openNotification` and the relationship actions revalidate the layout. Decision 032.
- **Weekly summary:** the `weekly_search_appearances` notification is made by the existing job `private.send_weekly_search_summaries` (Mondays 05:00 UTC). The App only displays it.
- **Routes added by spec 08** (stories, no new table, no migration; `flags.stories` is on):

| Route | Group | What it is |
|---|---|---|
| `/home/story` | app | Composer for the acting profile: text up to 280 characters, optional photo, background, audience (default connections). Max 10 active stories per profile |
| `/[handle]/stories` | public | Viewer. One story per request, chosen by `?id=`; Previous, Next and Close are plain links. Every failure (unknown handle, expired, deleted, not visible) renders the same not available state. Signed out visitors are redirected to sign in. Noindex, `private, no-store` |

- **`src/features/stories/`:** pure logic (`active.ts`, `schema.ts`, `background.ts`, `view-model.ts`, `record-decision.ts`, `profile-ring.ts`, `relative-time.ts`), `queries.ts` (`getStoryViewerData`, `getMySeenStoryIds`, `getMyStoryForEdit`), `actions.ts` (`createStory`, `deleteStory`), `record-view.ts` and components (`composer.tsx`, `viewer.tsx`, `story-card.tsx`, `story-ring.tsx`, `story-keys.tsx`, `story-delete.tsx`). Story visibility always comes from `page_items` for the Acting_Profile through `getPageRows`; the only direct `content_items` read is the owner's `getMyStoryForEdit`. Story code never reads circle tables and never uses the admin client.
- **Ring:** `/[handle]` builds the ring from the `page_items` rows it already fetched (no extra call). A viewer who cannot see any active story gets exactly the markup of a profile with none. Unseen is a 2 px ring and seen is a 1 px ring; the owner and managed owners always see the seen ring. The seen set is one `story_views` read for the Acting_Profile, skipped for signed out visitors, not onboarded viewers and owners. The ring links to `/<handle>/stories` and records nothing.
- **View recording:** the viewer page calls `shouldRecordStoryView` and, when it returns a viewer, runs `after(() => recordStoryView(...))` with the client made during render (same pattern as decision 030). One upsert of `story_id` and `viewer_profile_id` with duplicates ignored. Not recorded for signed out visitors, viewers not onboarded, the owner or a managed owner, View as, or a prefetch. The ring, the error state and the composer never record. Only the viewer page may import `record-view.ts`; a source scan test checks it.
- **No viewer list UI yet.** Views are stored, but nothing in the app shows the owner who viewed (task 11 was cut). The Privacy page already says the owner can see viewer names.
- **The home row is NOT built.** `/home` shows no story row (task 9 was cut). The data helpers `buildHomeStoryRow` (`view-model.ts`) and `getHomeStoryRowData` (`queries.ts`) exist and are tested, but no component or page uses them. The ring on the profile and the composer link are the only entry points.
- **Story files:** uploaded to `private-media` as `<profile id>/story/<uuid>.webp` through the same pipeline as gallery photos (image kind `story`, long edge 2048). Only the shown story's file is signed, for 120 seconds. Photos are removed on delete and when a database write fails; expired files stay in storage (see `docs/future-features.md`).
- **View as:** `story` is registered in `RENDERERS` (`StoryCard`), so the Preview and the real page share one renderer. The Preview opens no viewer and records nothing.
- **Caching:** `/[handle]/stories` is covered by `isStoryViewerPath` in `proxy.ts`, a regex in `network-only.ts` and `/*/stories` in `robots.ts`. `/home/story` is covered by the existing `/home` entries.
## Decisions

Architecture decision records live in `docs/decisions/`. Add a new `NNN-title.md` for every meaningful technical choice.

- 001 Vouches in their own table
- 002 `can_view` as a core function with a wrapper
- 003 Relationships changed only through RPC
- 004 Minimum age is 18
- 007 TypeScript 5.9.3, because typescript-eslint does not support 7.0
- 008 Serwist through `@serwist/turbopack`
- 029 to 033 (notification read state, view recording with `after()`, rows and keyset paging, unread count, repeat notifications)
- 009 and 010 (relationship button, `create_business`) are written in spec 02 task 17.2

## Kiro setup

Steering in `.kiro/steering/`, hooks in `.kiro/hooks/` (secret key guard, destructive database guard, type check on save, English and Swahili key parity, build diary, privacy tests on migration, on demand privacy audit), reviewer agents in `.kiro/agents/` (privacy, design, security, legal), specs in `.kiro/specs/`.
