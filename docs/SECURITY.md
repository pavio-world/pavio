# Pavio: security

Privacy rules and how visibility is decided are in `.kiro/steering/privacy.md`. This file covers everything around them: sign in, secrets, environment variables, storage, the API surface and AI limits. Read both before touching any of it.

## Sign in

- Supabase Auth with email magic link and Google. Pavio stores no passwords.
- Session and token lifetimes are the Supabase defaults. Do not change them without writing a decision record.
- Magic link (email OTP) expiry is 3600 seconds. The OTP rate limit is 360 per hour. Emails sent per hour is 100, raised from the built in default of 2 once Resend became the SMTP provider (sender `hi@pavio.world`, name Pavio, domain `pavio.world` verified in Resend).
- Google sign in is configured in Supabase. The "Continue with Google" button shows only when `AUTH_GOOGLE_ENABLED=true` is read on the server, and `signInWithGoogle` checks the flag again.
- `src/proxy.ts` verifies the session with `getClaims()` on every request that is not an asset path. Never use `getSession()` on the server.
- A login is not an identity. Every action is performed as a profile, and every rule checks the profile being acted as (`acts_as`), never only `auth.uid()`.
- Roles: `anon` (signed out), `authenticated` (signed in), and `service_role` (the secret key, which bypasses RLS). A person can manage several profiles through `profile_managers`, with a manager role.

## Secrets

The secret key rules are in `privacy.md` section 6 and `tech.md`. In short: only `src/lib/supabase/admin.ts` and `supabase/seed/` may use the secret key, and a hook blocks it elsewhere.

- Never commit a real `.env` file. Only `.env.example` is committed. Never print a secret in logs, errors, commits or chat.
- Anything prefixed `NEXT_PUBLIC_` is visible in the browser. Only the Supabase URL, the publishable key and the site URL may carry that prefix.

## Environment variables

Defined in `.env.example`. Real values live in `.env.local` for development and in the Vercel project settings for production.

| Variable | Scope | Used by | Notes |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | browser and server | Project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | public | browser and server | Safe in the browser because RLS protects data. |
| `NEXT_PUBLIC_SITE_URL` | public | app | Used for links and redirects. |
| `SUPABASE_DB_URL` | local only | property tests | Direct database connection. Points only at `pavio`, never `pavio-prod`. Never set in Vercel. |
| `SUPABASE_SECRET_KEY` | server only | `admin.ts`, seed | Bypasses RLS. Needed in Vercel, because `src/lib/ai/` records usage through `admin.ts`. Never `NEXT_PUBLIC_`. |
| `AUTH_GOOGLE_ENABLED` | server only | `/sign-in` | `true` shows the Google button. Default `false`. |
| `AI_API_KEY` | server only | `src/lib/ai/` | Never sent to the browser. |
| `AI_MONTHLY_SPEND_CAP_USD` | server only | `src/lib/ai/` | Global monthly cap. |
| `LASTFM_API_KEY` | server only | Last.fm route handler | Built last. |

## Cookies

| Cookie | Set by | Attributes | Holds |
|---|---|---|---|
| `sb-...` (Supabase session) | `@supabase/ssr` in `proxy.ts`, server client | Set by the library. Responses that refresh it carry `Cache-Control`, `Expires` and `Pragma` headers so no shared cache stores them | The session |
| `pavio_acting` | `switchActingProfile` | `httpOnly`, `secure` in production, `sameSite=lax`, `path=/`, session lifetime | The profile id being acted as. A hint only: it is checked against `my_profiles()` on every read |
| `pavio_lang` | `setLanguage` (signed out only) | `httpOnly`, `secure` in production, `sameSite=lax`, `path=/`, one year | `en` or `sw` |
| `pavio_theme` | `writeThemeCookie` in the browser | `sameSite=lax`, `path=/`, one year, `secure` on https, not httpOnly because the toggle writes it | `light`, `dark` or `system` |

The `(app)` routes are sent with `Cache-Control: private, no-store`.

## Spec 02 routes and business creation

- `/connections`, `/circles`, `/circles/[id]`, `/business/new`, `/business/edit` and `/edit` are `(app)` routes: `proxy.ts` sends `Cache-Control: private, no-store`, a signed out request is redirected to `/sign-in?next=<path>`, and the service worker treats them as network only (`src/lib/pwa/network-only.ts`). They are also disallowed in `robots.ts`.
- `/[handle]` shows a button that depends on the session, so a signed in response is `private, no-store` (`isProfilePath` in `proxy.ts`). A signed out response is not marked. The page is noindex.
- `create_business` is the only way to create a business page. It is a security definer function that checks `acts_as`, accepts only a person acting profile and allows at most 10 businesses per login. The `profiles_authenticated_insert` policy now allows only `type = 'person'`, so a direct business insert fails. Any future import or admin tool must call `create_business` or use the secret key in an allowed place.
- Circle actions create no notification and log no database error message (checked by `20_circle_silence.test.sql` and `src/features/circles/silence.test.ts`).

## Spec 03 route: `/view-as`

- `/view-as` is an `(app)` route: `proxy.ts` sends `Cache-Control: private, no-store`, a signed out request is redirected to `/sign-in?next=<path and query>`, the service worker treats it as network only (`network-only.ts`), `robots.ts` disallows it and the sitemap does not list it. The page is noindex.
- The owner comes from the Acting_As_Helper, and the database checks `acts_as` inside `view_as`. The `viewer` query parameter is never trusted: the database accepts any uuid, so the app validates it in `resolveViewer` against the owner's own connections and followers and passes the matching option's id, not the raw string. An unknown or ineligible viewer falls back to a stranger with one notice.
- No trace rule: previewing writes nothing. There is no notification, view count, search mark, cookie or local storage entry, and the viewer is not remembered. `view_as`, `private.page_items`, `private.can_view` and `private.story_label` are `stable`. `src/features/view-as/silence.test.ts` scans the route and feature code for writes and logging.
- The circle filter is client only. Circle ids and private names reach only the picker, are never in a URL or request, and the picker is built only for the owner.
- A new preview style route needs an entry in the App_Route_List (`proxy.ts`), the Network_Only_List (`src/lib/pwa/network-only.ts`) and the `robots.ts` disallow list.

## Spec 04 route: `/search`
- `/search` is a `(public)` route. It works signed out and signed in, and it is noindex.
- **Caching:** `proxy.ts` sends `Cache-Control: private, no-store` for `/search` and anything under it (`isSearchPath`), signed in or not, because results depend on the searcher. The service worker treats it as network only (`network-only.ts`), so no result is stored on the device. `robots.ts` disallows `/search`, `/search?` and `/search/`. There is no sitemap entry for it.
- **No logging of queries:** the query text, city, page and searcher id never reach a log, an error message, a header or a page title. Errors go through the Error_Map with fixed messages. `src/features/search/silence.test.ts` scans the route and feature code for this.
- **Proxy rule:** a new route whose response depends on the viewer needs an entry in `proxy.ts` for `Cache-Control`, the Network_Only_List and the `robots.ts` disallow list. Prefetch requests are skipped by the proxy matcher and the page uses `prefetch={false}` on its links, so a prefetch never runs a search or records an appearance.
- **Hosting logs:** a search is a `GET` with the text in the URL (`/search?q=...`), so the hosting platform's request logs (Vercel) may hold search terms. Pavio does not control that. Keep log retention short and say so in the privacy policy before real users arrive.
- The searcher id comes from the server session, never from a parameter. The rate limit decision is in `docs/DEPLOYMENT.md`.

## Spec 05 routes: vouches and the Top 8
- `/vouches`, `/vouches/new` and `/vouches/[id]/edit` are `(app)` routes (`APP_ROUTES` in `proxy.ts`): `private, no-store`, a signed out request is redirected to `/sign-in?next=<path>`, network only in the service worker, disallowed in `robots.ts`. The word `vouches` is a reserved handle.
- **Caching, before and after.** Before spec 05 only a signed in `/[handle]` response was `no-store`. Now every non prefetch response for a profile path is `private, no-store`, signed in or not, because the page lists vouches by viewer. The page itself also has a prefetch guard (`isPrefetchRequest`): a link prefetch reads nothing (`getPageRows` and `getVouchState` return empty), so a prefetch never runs `page_items` or caches a row. Signed out redirects from app routes also carry `private, no-store`, so no shared cache keeps a redirect.
- **Server actions** act as the profile from the Acting_As_Helper, never from a form field. The database enforces authorship, audience, the cap of 8 and who may vouch; the app maps errors through the Error_Map with fixed messages.
- **Silence rules.** Writing, editing, featuring, hiding or deleting a vouch tells nobody beyond the existing "vouched for you" notice, which carries no vouch text. A hide by the subject is invisible to the author. A vouch's audience and circles are never shown to the subject. Vouch text is rendered as plain text, never as HTML. `src/features/vouches/silence.test.ts` scans the code for console calls that mention a value and for `features/circles` imports.
- **Closed column.** `updated_at` on `vouches` is not granted for select (migration `20261202152255`). Otherwise an author could see the column change when the subject hides a vouch. The trigger still maintains it.
- **Known limit (decided by Dominic).** A Hidden_Vouch is absent from the subject's Endorsements for every viewer, including its own author, because the database lists endorsements without hidden rows. The author still sees it in their own Top 8 and Written tab. The app adds no other signal of the hidden flag.

## Spec 06 routes: writing, gallery and the Update
- `/write`, `/write/[id]` and `/gallery` are `(app)` routes (`APP_ROUTES`): `private, no-store`, signed out requests redirect to `/sign-in?next=<path>`, network only in the service worker, disallowed in `robots.ts`. `/p/[id]` is public, noindex, and every non prefetch response is `private, no-store` (`isPostPath`) with no sign in redirect. `write` and `gallery` are reserved handles.
- **Upload checks, in order:** Zod on the form; size cap (3.5 MB, 4 MB action body limit); file type decided from the signature bytes only (JPEG, PNG, WebP), never the filename or declared type; pixel cap of 40,000,000 (`limitInputPixels`); full decode and re-encode by `sharp`. A decode error returns one fixed message and logs only the error name. Storage policies check the owner folder, the kind and the bucket as a second layer.
- **EXIF and location removed:** every upload is re-encoded to WebP without metadata, so camera data, GPS position and embedded thumbnails never reach storage. Auto rotate is applied first so the picture keeps its orientation. There is no automated test for metadata removal yet (the optional property test 6.2 was skipped); check one real phone photo by hand.
- **Signed URLs:** minted on the server with the request's own client, never the secret key, only for rows `can_view` already returned, valid 300 seconds, and the files are uploaded with `cacheControl: "300"`. They are never put in a cookie, log, notification or the service worker (the `/object/sign/` path is network only). The expired Update photo fails to sign because the storage select policy follows `can_view`.
- **Silence rules:** no write in this spec creates a notification. Photos, posts and Updates reveal nothing about circles: the owner's screens receive circle ids and labels only as `{ id, label }` props, and no viewer sees an audience. An Update's time left and "Expired" show to the owner only. A missing, hidden or not owned post gives the same 404. Replacing or clearing an Update leaves no trace for viewers. User text (posts, captions, place, Update) is rendered as text, never `dangerouslySetInnerHTML`, and never passed through `t()`.
- **No secret key:** the content code uses the session client only. `src/features/content/silence.test.ts` scans the feature, the profile files and the new routes for forbidden patterns (admin client, `NEXT_PUBLIC_`, `item_circles`, `private_name`, notifications, `createSignedUrl` outside `storage.ts`, `<Link` without `prefetch={false}`).
- **Hosted check:** `npx tsx supabase/seed/storage-checks.ts` runs the storage rules against the `pavio` project with three temporary people and deletes them afterwards.
- **Closed gap:** Spec 00 requirement 11.14 (no expiry on a status) is reversed for `status` only. Expiry is set by a trigger from a fixed preset, never by the client.

## Spec 07 route: `/notifications`
- `/notifications` is an `(app)` route (`APP_ROUTES`): `private, no-store`, signed out requests redirect to `/sign-in?next=%2Fnotifications`, network only in the service worker, disallowed in `robots.txt` and noindex.
- **Acting_Profile on top of RLS:** every read filters `recipient_profile_id` to the acting profile and to the six known types, so the profile switcher shows the right list. The page, the count and both actions read the Acting_Profile from `getActingContext()`, never from input.
- **Two Server_Actions, no GET write:** `markAllRead` and `openNotification` update only `read_at` on unread rows of the Acting_Profile. `openNotification` takes a uuid `id` and a `to` path that must match a closed shape (`/connections`, `/search`, `/vouches?tab=received` or `/<handle>` in handle format); anything else redirects to `/notifications` and writes nothing. Another profile's id gives the same neutral result as an unknown id. Nothing is marked on render, prefetch or GET.
- **View recording:** `record_profile_view` is called from one place, `recordView`, inside `after()` on `/[handle]`, with the user's own client (no secret key). It is skipped for signed out visitors, viewers who are not onboarded, prefetch requests and any page the viewer manages. A business viewer is recorded under the business. The database keeps one row per viewer, page and Nairobi day. Errors are logged by code or error name only.
- **Silence rules:** a row shows the actor's name, a fixed sentence and a time. No vouch text, circle name, label or audience is read or shown, and notifications for circle changes are never created. Notification code names no table except `notifications` (and `profiles` for cards), never `profile_views`, `reference_id` or circle tables, and no admin client. `src/features/notifications/silence.test.ts` scans for this. Every link uses `prefetch={false}`.
- **Open item:** profile views and notifications have no retention limit yet (`docs/LEGAL.md` item 7).

## Spec 08 routes: stories
- `/home/story` is an `(app)` route (covered by the `/home` entry in `APP_ROUTES`, `network-only.ts` and `robots.ts`). `/[handle]/stories` is a viewer route: `isStoryViewerPath` in `proxy.ts` sends `private, no-store` and redirects a signed out request to `/sign-in?next=...`, `network-only.ts` has its own regex, `robots.ts` disallows `/*/stories`, and the page is noindex. No migration was added.
- **Acting profile rule:** `createStory`, `deleteStory`, the viewer, the ring and view recording all read the Acting_Profile from `getActingContext()`, never from input. A story is created with `p_owner` set to the Acting_Profile, and delete filters on `owner_profile_id` and `content_type = 'story'`. Acting as one managed profile never shows another managed profile's story (tested with two managed profiles under one login). Visibility is decided by `page_items` and `can_view`; the app adds only the expiry filter (`isStoryActive`).
- **Ids from the client:** `?id=` goes through `uuidSchema` and must be in the viewer's own active list. A bad id, a missing story, an expired story and a story the viewer cannot see give the same not available state. Delete gives one message for a bad id, a missing story and another profile's story. A prefetch reads and signs nothing.
- **Signed URLs:** story photos are signed for 120 seconds (`SIGNED_URL_SECONDS.story`), against 300 seconds for gallery and Update photos, so a story link dies in about 2 minutes instead of 5. The window is about 3 minutes in the worst case counting browser delay, against about 6 for gallery and status. One file is signed per viewer request (the shown story), only for rows `page_items` returned and not expired, with the user's own client and never the secret key. Only `storage.ts` calls `createSignedUrl`.
- **Upload:** the same checks as spec 06 (size cap, signature bytes, pixel cap, re-encode to WebP without EXIF or location). The active story cap of 10 is an app rule with a known race (two simultaneous posts could reach 11).
- **View recording:** `recordStoryView` runs inside `after()` on the viewer page only, with the user's client, as the Acting_Profile. It upserts two columns and ignores duplicates. It is skipped for signed out visitors, not onboarded viewers, the owner or a managed owner, View as and prefetch. It never throws, never retries, and logs only a database error code or an error name. It creates no notification. Views are recorded but there is no viewer list UI yet, so nobody can see them in the app.
- **Silence rules:** story code never reads `circles`, `circle_members` or `item_circles`, and never names the admin client. The label shown to a viewer is only the circle's member label, "Only for you" or "Shared with you", from the row fields. User text is rendered as text, never `dangerouslySetInnerHTML`. Every `<Link>` has `prefetch={false}`. `src/features/stories/silence.test.ts` scans for these.

## Content Security Policy and headers

`src/proxy.ts` makes a fresh nonce for every request and sends `Content-Security-Policy` built by `buildCsp` in `src/lib/security/headers.ts`. Scripts allow `'self'`, the nonce and `'strict-dynamic'`, with no `'unsafe-inline'`. Styles allow `'self'` and the nonce. Images and connections allow the Supabase origin (`connect-src` also allows its `wss` host). `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` and `upgrade-insecure-requests` are set. Development adds `'unsafe-eval'` and `'unsafe-inline'` for styles.

Static headers on every response, also set in `next.config.ts` so asset responses carry them: `Strict-Transport-Security` (two years, includeSubDomains, preload), `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff` and `Permissions-Policy` (camera, microphone, geolocation and browsing-topics off).

The one inline script is the theme no flash script. It carries the nonce, and the `react/no-danger` lint rule is an error everywhere else.

## Fonts and TypeScript

Fonts (Inter and Bricolage Grotesque) load through `next/font/google`, which downloads them at build time and serves them from Pavio's own origin, so `font-src 'self'` holds. TypeScript is pinned to 5.9.3 (decision 007). The service worker is built with `@serwist/turbopack` (decision 008).

## API surface

- Row Level Security is on for every table. Default grants are revoked and each function grant is deliberate.
- The Supabase advisor reports exactly 6 functions callable by `anon` and 28 callable by `authenticated`. That list is an allowlist. A new function is private until a migration grants it, because default execute grants are revoked (migration `setup_private_schema_and_privileges`). The advisor results are checked after every migration, and the baseline is exactly those 34 warnings. Spec 02 task 3.2 raised `authenticated` from 27 to 28 (`create_business`); the advisor was re-checked in task 15.4 and shows only that baseline.
- Security definer functions set `search_path = ''` and use fully qualified names.

## Storage

- `public-media` is public, 5 MB limit, JPEG, PNG and WebP only. It holds avatars, covers and images inside writing. The app uploads WebP only.
- `private-media` is private, 10 MB limit, same types. It holds gallery, story and Update photo (`status`) files and is read through signed URLs, and only when `can_view` allows the item that references the file.
- Files live under a folder named for the owning profile. Policies check that folder.

## AI and third parties

The rules are in `privacy.md` section 8 and `tech.md`. What to know here:

- `src/lib/ai/` calls `ai_can_call` (as the user) before the model, then `ai_record_call` after. `ai_record_call` can be executed only by `service_role`, so it runs through `admin.ts`. This is the one allowed production use of the secret key besides the seed. Do not look for a second place for it.
- Usage is stored per login and per Nairobi day in `ai_usage`, with a daily limit per user and a global monthly cap.
- Resend sends sign in emails as the Supabase SMTP provider. It receives email addresses and nothing else.

## Known open items

- Supabase Auth "leaked password protection" shows as a warning. It does not apply because there are no passwords. Dominic decides whether to silence it.
