# Design Document

## Overview

Spec 06 gives Pavio three kinds of page content that already exist in the Database and have no screens: Writing (Posts, always public), Gallery (Photos with a chosen audience) and the Update (the `status` line, now with an optional photo, place and expiry). It also gives the profile page its four tabs (About, Gallery, Vouches, Blog) and registers the `writing`, `gallery` and `status` Section_Renderers. It adds:

- one migration, the Expiry_Migration, that lets a `status` carry a photo, a place and an expiry (Requirement 7), with its pgTAP file;
- one migration, the Reserved_Handles_Migration, for the new top level routes `write` and `gallery` (Requirement 14);
- the Content_Schema, the pure Update and image logic, the server only Upload_Pipeline (`sharp`) and storage helpers, the Content_Queries and the Content_Actions;
- the routes `/write`, `/write/[id]`, `/gallery` in `(app)` and the public `/p/[id]`;
- the Update_Control on `/edit` and `/business/edit`;
- one shared `ProfileSections` component (Update card, tab bar, tab panel) used by the profile page and the View as preview, and the three new renderers in the Section_Registry;
- the "More" menu in the shell, strings in English and Swahili, and the caching and silence checks.

The Database stays the only place that decides who sees an item. The App adds no visibility rule, no second SQL function, no secret key and no `NEXT_PUBLIC_` variable. The property tests in `tests/property/` are not run (Requirement 19.7). The mockup (`docs/kiro-prompts/assets/06-profile-tabs.png`) was read; this spec is function first and builds its structure, not its look.

### Facts verified in the repository

These were checked against the migrations and the code on branch `spec/06-writing-gallery-status` (created from `main` at the merge of spec 05, commit `0a512b3`). They correct or add to the requirements' fact list.

1. **`content_items` has a direct insert path.** `grant insert (owner_profile_id, content_type, audience, details, parent_id, group_id)` and the policy `content_items_authenticated_insert` (`acts_as(owner_profile_id)`) exist next to `create_content_item`. Update is granted for `(audience, details, parent_id)` only, delete for the whole row, and select for a column list that includes `expires_at` and not `audience`. Because the API can insert directly, every rule for an Update must live in the trigger and the check constraints, not in `create_content_item`.
2. **The trigger.** `private.content_items_before_write` (latest version in `20261130164336_fix_content_group_membership.sql`) sets `expires_at` on insert for stories only, deletes the owner's other `status` rows in the same statement, restores `created_at` and `expires_at` from the old row on an API update, and forces `created_at = now()` for an API insert. `private.is_api_caller()` separates API callers from seed and tests.
3. **`content_items_story_expiry`** is `check ((content_type = 'story') = (expires_at is not null))`. `content_items_one_status_uq` is a partial unique index on `owner_profile_id where content_type = 'status'`. `content_items_image_path_owner` and `content_items_cover_image_path_owner` require the first path folder to be the owner id.
4. **`private.content_details_valid`** (latest version in `20261126004146_fix_content_image_path_kind.sql`): `status` today needs `text` (1 to 100), an optional `emoji` (a string of at most 8 characters) and refuses `image_path`. `gallery` needs a three part `image_path` with second part `gallery`. `writing` checks only that `cover_image_path` has `writing` as its second part, not the part count.
5. **`private.media_kind_allowed`** (in `20261126155546_create_storage_buckets.sql`): `public-media` allows `avatar`, `cover`, `writing`; `private-media` allows `gallery`, `story`. The insert, update and delete policies on `storage.objects` all call it and `acts_as(try_uuid(first folder))`.
6. **Storage read policy for `private-media`.** `storage_private_media_authenticated_select` allows the owner folder, or any object whose name equals `details ->> 'image_path'` of a `content_items` row the caller can see under RLS. The `anon` policy is the same without the owner branch. The match is on `image_path` only. A status photo therefore needs only the `status` kind to become readable by exactly the viewers `can_view` allows, and it stops being readable for everyone but the owner when the item expires.
7. **`page_items`** returns `audience` only when `p_viewer = p_owner`, and returns `expires_at` to every viewer. `can_view` returns true for the owner before it checks expiry, so the owner's own expired Update is returned to the owner and to nobody else. The owner can be recognised in a row by `audience !== null`.
8. **Page code today.** The profile page shows only `top8` and `received` (it passes `sections={["top8","received"]}` and never renders `content` rows). `ProfileHeader` shows the avatar, name, place, bio, tags and counts, and the preview page also renders it. The preview passes `sections={["content","top8","received","other"]}` with `showEmpty`. `RENDERERS` has `top8` and `received`; `content` rows use the Generic_Card, whose `excerptOf` reads `title` for `writing`, `caption` for `gallery`, `text` for `status`.
9. **The view as silence test** (`src/features/view-as/silence.test.ts`) scans `src/features/view-as` and `src/app/(app)/view-as` and forbids the words `content_items`, `can_view`, `page_items`, `admin`, any `fetch(`, `.insert(`, `localStorage`, and imports of `features/circles` outside the picker. The registry and `SectionList` live there, so they may import display components but nothing in them may read or write.
10. **Proxy and service worker.** `proxy.ts` keeps `APP_ROUTES` by hand (signed out redirect and `no-store`), and sets `no-store` for single segment handle shaped paths and `/search`. `network-only.ts` lists prefixes by hand and already returns true for any request to the Supabase host, any `/object/sign/` path and any `token` query. Every runtime rule in `sw.ts` is `NetworkOnly`. The CSP `img-src` already allows the Supabase origin. `robots.ts` lists disallowed paths by hand.
11. **Reserved handles.** `profiles_handle_format` is `^[a-z][a-z0-9_]{2,29}$` (three characters or more). A one letter route such as `/p` cannot collide with a handle and `reserved-handles.test.ts` ignores names that fail the format. `write` and `gallery` pass the format and must be reserved. The word lists to extend are in `supabase/tests/01_schema.test.sql` (line 74 to 79, 34 words today) and `supabase/tests/17_terms_acceptances.test.sql` (line 28).
12. **Packages.** `sharp` 0.35.6 is installed only as an optional dependency of Next.js and is not in `package.json`. `zod` is 4.6.7, `next` 16.4.6. `src/features/circles/queries.ts` exports `listCircles(acting)`, which the vouch form routes already use.
13. **Hosting limits that change the upload design.** Next.js server actions accept 1 MB by default. A Vercel function accepts a request body of about 4.5 MB, which is below the 10 MB bucket limit and below a typical phone photo. Both are platform limits, not facts in this repository; see the assumptions table and Risk 1.

## Assumptions (open questions answered with the recommended answer unless stated)

| Open question | Assumed answer | Note |
|---|---|---|
| 1 Drafts, slugs, tags | None (decided). | No migration. |
| 2 Post route, excerpts | `/p/<post id>`; the Blog tab shows a 160 character excerpt with a link. | The id is a uuid, so a bad id is a plain 404. |
| 3 Images in a post body | No. Cover image only. | |
| 4 Where the Update is set | A section on `/edit` and `/business/edit` (anchor `#update`). | No new route, so no reserved word. The `/home` link is cut (cut list). |
| 5 Audience remembered | No. Chosen each time, default `connections`. | |
| 6 Photos before See all | 6 on the Gallery tab. | |
| 7 Limits and target | Resize to a long edge of 2048 px (Photos, Update photos) and 1600 px (covers), re-encode to WebP quality 82 on the server. **Upload limit 3.5 MB per file**, not 10 MB. | The 3.5 MB limit follows from fact 13. The buckets keep their 10 MB and 5 MB limits; no migration. |
| 8 Compress on the phone | **Changed from the recommendation: yes.** The browser downscales to the target and re-encodes before upload; the server still validates, strips and resizes everything. | A 10 MB phone photo cannot reach a Vercel function otherwise (Risk 1). Dominic must confirm. |
| 9 Delete the file at once | Yes, in the same action, after the row is deleted. A failed delete is left for the orphan sweep. | |
| 10 Businesses | Same three sections. A business's `connections` audience means its followers (database rule). Circles only if the business has some. | |
| 11 Update text | Plain text, one emoji kept in its own field. | |
| 12 Place | Free text, 1 to 80 characters. | |
| 13 Audience line | "People outside this audience will not see your Update." | |
| 14 Expiry presets | 24 hours (default), 3 days, 1 week, 2 weeks, no expiry. | |
| 15 Owner sees expired Update | Yes, marked "Expired" with a "Set a new Update" button (decided). | |
| 16 Expired photo removal | The file is deleted when the row is replaced or cleared. No cron. | See "Expiry and files". |
| 17 See all | Same tab, `?tab=gallery&all=1`, at most 60 photos. | |
| 18 About tab | Text only: bio and "what I do" tags. | |
| 19 Business tabs | The same four tabs. | |
| 20 Shell nav | A native `<details>` "More" menu. | |
| 21 Out of scope mockup parts | Verified tick, Online dot, Contact and Message buttons, mutual connections avatars, "Vouched for by" avatars, Listening card, cover banner, five item bottom bar. | Recorded in `docs/future-features.md`. |

## Architecture

### Data flow of the profile page

```mermaid
flowchart TD
  subgraph "/[handle]"
    A[Request] --> PX[proxy.ts: private, no-store]
    PX --> PG[page.tsx]
    PG --> PF{prefetch?}
    PF -- yes --> HD[header only, no rows, no signing]
    PF -- no --> PI[getPageRows: one page_items call]
    PI --> GR[groupRows: partition rows]
    GR --> SG[signPageMedia: gallery and status rows shown now]
    SG --> PS[ProfileSections]
    GR --> CP[getCardProfiles for vouch rows]
    CP --> PS
    PS --> UC[Update card via SectionList status]
    PS --> TB[tab nav, native links]
    PS --> TP[tab panel via SectionList]
    TP --> RG[Section_Registry: writing, gallery, status, top8, received]
  end
  subgraph "/view-as"
    P2[page.tsx] --> VA[view_as rpc] --> GR2[groupRows] --> SG2[signPageMedia] --> PS
  end
```

`ProfileSections` is the only component that decides which sections show on which tab. Both pages import it, so the page and the preview cannot drift (Requirement 11.13, 12.2).

### Upload and write flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Server action (acting profile session)
  participant S as Storage
  participant D as Database
  B->>B: downscale and re-encode (canvas), strips EXIF
  B->>A: FormData (file ≤ 3.5 MB, fields)
  A->>A: Zod, acts as, sniff bytes, sharp: rotate, resize, WebP, no metadata
  A->>S: upload <profile>/<kind>/<uuid>.webp
  A->>D: create_content_item (one request)
  alt row failed
    A->>S: remove the new file
    A-->>B: mapped error
  else row created
    A->>S: remove the old file (replace only, best effort)
    A-->>B: ok
  end
```

The file is stored before the row because the row's `image_path` must point at a file and the Database cannot check it exists. Failure of the file step creates no row. Failure of the row step removes the file. A crash between the two, or a failed file removal, leaves an unreferenced file that only its owner can read; `removeUnreferenced` cleans it on the next content action (see "Orphan files").

### Layering

- Pure and React free: `schema.ts`, `expiry.ts`, `update-logic.ts`, `image.ts`, `view-models.ts`, `profiles/tabs.ts`, `profiles/media-paths.ts`.
- Server only: `image-pipeline.ts`, `storage.ts`, `queries.ts`, `actions.ts`, `profiles/page-rows.ts`, `profiles/page-media.ts`.
- Display only (props in, markup out): `post-card.tsx`, `photo-tile.tsx`, `update-card.tsx`, `profiles/profile-sections.tsx`.
- Client: `photo-tile-dialog.tsx` (the native `dialog`), `upload-form.tsx` with `client-resize.ts`, `audience-fields.tsx`, `confirm` buttons.

## Components and Interfaces

### Folder layout

```
src/features/content/
  schema.ts            Zod: post, photo, update, ids, audience; FormData readers
  expiry.ts            EXPIRY_PRESETS, expiresInOf(preset), timeLeft(expiresAt, now)
  update-logic.ts      planUpdateSave, planUpdateClear (which files to delete)
  image.ts             sniffImage(bytes), LIMITS, targetEdge(kind), newObjectName(profile, kind)
  image-pipeline.ts    server only: processImage(bytes, {maxEdge}) with sharp
  storage.ts           server only: uploadImage, removeFiles, signUrls, publicUrl, removeUnreferenced
  queries.ts           owner reads and getPostById (the only file that reads content_items)
  actions.ts           server actions
  view-models.ts       toPostCard, toPhotoTile, toUpdateCard
  post-card.tsx  photo-tile.tsx  update-card.tsx           renderers (pure display)
  photo-tile-dialog.tsx                                     client, native dialog
  upload-form.tsx  client-resize.ts  audience-fields.tsx    client forms
  post-form.tsx  update-control.tsx  photo-list.tsx         owner screens
  silence.test.ts  (and one *.test.ts per pure file)
src/features/profiles/
  tabs.ts                 TAB_KEYS, parseTab, parseAll, TAB_SECTIONS
  profile-tabs.tsx        the nav
  profile-sections.tsx    Update card + nav + panel + stories, shared by page and preview
  about-panel.tsx         bio and tags (moved out of ProfileHeader)
  media-paths.ts          pure: pathsToSign(rows)
  page-media.ts           server only: signPageMedia(rows) -> Map<item id, url | null>
src/app/(app)/write/page.tsx            new post
src/app/(app)/write/[id]/page.tsx       edit post
src/app/(app)/gallery/page.tsx          gallery screen
src/app/(public)/p/[id]/page.tsx        Post_Page
```

No file under `src/features/content/` imports `src/features/circles` (circle silence, as in spec 05). The route files `write/page.tsx`, `write/[id]/page.tsx` do not need circles; `gallery/page.tsx`, `edit/page.tsx` and `business/edit/page.tsx` call `listCircles` and pass plain `{ id, label }` props down.

### 1. The Expiry_Migration (Requirements 7, 9; Dominic approves the plan before it is applied)

File `supabase/migrations/<timestamp>_status_photo_place_expiry.sql` and `supabase/tests/22_status_photo_place_expiry.test.sql`. No earlier migration is edited; all four objects are replaced with `create or replace` or a constraint swap.

**Plan, in order:**

1. **Constraint.** Drop `content_items_story_expiry`. Add `content_items_expiry_by_type`:

   ```sql
   check (case content_type
            when 'story'  then expires_at is not null
            when 'status' then true
            else expires_at is null end)
   ```

   Existing rows pass (stories have an expiry, nothing else has one). Stories stay exactly 24 hours (the trigger is unchanged for them).
2. **Duration input.** The App passes the duration as `details.expires_in`, a string preset `'24h' | '3d' | '1w' | '2w'`. Absent means no expiry. This works for both insert paths (fact 1) without changing any function signature. The optional function parameter named in Requirement 7.3 is not added, so Requirement 7.13 (both supplied) cannot occur and needs no rule.
3. **Cap in the Database.** A new pure helper `private.status_expires_at(p_created_at timestamptz, p_details jsonb)` returns `created_at + interval` for the four presets and null otherwise. The preset set is closed by `content_details_valid` (step 5), so the largest possible expiry is 14 days and no value outside the set can be stored.
4. **Trigger.** In `private.content_items_before_write`, the insert assignment becomes:

   ```sql
   new.expires_at := case new.content_type
     when 'story'  then new.created_at + interval '24 hours'
     when 'status' then private.status_expires_at(new.created_at, new.details)
   end;
   ```

   The API update branch is unchanged: `new.expires_at := old.expires_at`, so an API caller cannot extend or set an expiry on update, and `expires_at` has no column grant for insert or update (the existing 42501 test line 510 of file 07 stays true). For trusted callers (seed, tests) an update of a status recomputes the expiry from `details` and `created_at`, as stories already do. The one status per owner delete stays as is. The function keeps its signature, `security definer`, `set search_path = ''` and grants.
5. **Details validation.** `private.content_details_valid` `status` branch becomes: `text` and `emoji` as today; `image_path` null or a string of exactly three parts with second part `status` and a non empty third part; `place` null or a string of 1 to 80 characters; `expires_in` null or a string in the four presets. `writing` keeps refusing `image_path`. `gallery`, `story` and the fail closed `else` branch are copied unchanged. The existing `content_items_image_path_owner` constraint already forces the first folder to be the owner.
6. **Storage kind.** `private.media_kind_allowed`: `private-media` allows `gallery`, `story`, `status`. No storage policy changes, because the select policy matches `image_path` for any kind (fact 6).
7. **Comment.** The header comment states that this reverses Spec 00 Requirement 11.14 ("no automatic expiry") for `status` only.

**pgTAP file 22** covers (all inside a rolled back transaction): a status with `expires_in` `24h` gets `created_at + 24 hours`, and each of the four presets gets its exact interval; a status without `expires_in` has no expiry; `expires_in` `30d`, `0h`, a number and `null` string are refused (23514); a story is still exactly 24 hours; an expiry written by an API caller on insert is overwritten and on update is ignored, and `expires_at` is not writable (42501); a status `image_path` in another kind folder, in another profile's folder or with an empty file part is refused, and one in its own `status` folder is accepted; `place` of 0, 81 and a non string is refused, 80 accepted; `image_path` on `writing` is still refused; a non story non status item cannot hold `expires_at` (constraint, as a trusted caller); an expired status is visible to nobody but its owner through `can_view`, `page_items` and `view_as`; the storage select check (below); creating, replacing and deleting a status, a gallery item and a writing item adds no row to `notifications`. Existing assertions in file 07 (lines 210 to 217 and 685 to 706 and 745 to 775) stay true and are re-run, not edited. The storage assertions go in file 22 (not 15) so that file 15's plan count is untouched; they cover: a status photo is readable by a permitted connection, refused to a stranger, readable by `anon` when the status is public, refused to every non owner after expiry (set by a trusted back date) and still readable by the owner; an upload of kind `status` to `private-media` is allowed and to `public-media` is refused.

Advisor baseline: no new function is granted to `anon` or `authenticated` (`status_expires_at` lives in `private`, with grants revoked like the other private helpers and execute granted to nobody the API calls directly; the trigger runs it as definer), so the 6 and 28 warnings should not change. This is checked after applying.

### 2. The Reserved_Handles_Migration (Requirement 14)

`<timestamp>_reserve_write_gallery_handles.sql`: `insert into public.reserved_handles (word) values ('write'), ('gallery');`. The two pgTAP lists are extended to 36 words (files 01 and 17, including the comment text), and the new test `covers the write and gallery route folders` is added to `reserved-handles.test.ts`. `p` is not reserved because it cannot be a handle (fact 11); the test already ignores it. This migration is applied before the routes are created, as in specs 02 and 05.

### 3. Content_Schema (Requirements 1, 5, 8, 16)

One file, `schema.ts`, imported by forms, actions and tests.

- `cleanLine(max)` and `cleanText(max)`: normalise `\r\n` to `\n`, strip control characters (`\u0000-\u0008`, `\u000B`, `\u000C`, `\u000E-\u001F`, `\u007F`; `cleanText` keeps `\n`, `cleanLine` strips it too), trim, then check the length by code points with `Array.from`, so the bounds match what the Database counts. Empty after trim is an error where the field is required and null where optional.
- `postSchema`: `title` 1 to 200 (line), `body` 1 to 50,000 (text), no audience field.
- `photoSchema`: `caption` optional up to 500 (text), `audience` in `public | connections | circles`, `circleIds` uuid array required when `circles`, ignored otherwise.
- `updateSchema`: `text` 1 to 100 (line), `emoji` optional, exactly one grapheme (`Intl.Segmenter` count 1 and `\p{Extended_Pictographic}`), `place` optional 1 to 80 (line), `audience` and `circleIds` as above, `expiresIn` in the four presets or `none`.
- `idSchema`: `z.uuid()`.
- `readPostForm(fd)`, `readPhotoForm(fd)`, `readUpdateForm(fd)`: read the known keys only, so extra form fields are ignored.

### 4. Pure Update and image logic

`expiry.ts`:

```ts
export const EXPIRY_PRESETS = ["24h", "3d", "1w", "2w", "none"] as const;
export type ExpiryPreset = (typeof EXPIRY_PRESETS)[number];
// The details value the Database accepts; "none" means leave the key out.
export function expiresInOf(p: ExpiryPreset): "24h" | "3d" | "1w" | "2w" | undefined;
export const PRESET_MS: Record<"24h" | "3d" | "1w" | "2w", number>; // used by tests and the label only
export type TimeLeft = { kind: "none" } | { kind: "left"; days: number; hours: number } | { kind: "expired" };
export function timeLeft(expiresAt: string | null, now: string): TimeLeft;
```

`timeLeft` rounds up to whole hours below 48 hours and shows whole days above, so "Expires in 23h" matches the mockup.

`update-logic.ts`:

```ts
// previous: image path of the Update being replaced (null when none or no photo)
export function planUpdateSave(previous: string | null, next: string | null):
  { deleteAfterSuccess: string[]; deleteOnFailure: string[] };
export function planUpdateClear(previous: string | null): { deleteAfterSuccess: string[] };
```

`planUpdateSave` returns `deleteAfterSuccess = [previous]` only when `previous` exists and differs from `next`, and `deleteOnFailure = [next]` when `next` exists. The replace itself is one insert (fact 2), so there is no "delete then insert" in the App.

`image.ts` (pure):

- `LIMITS = { uploadBytes: 3.5 * 1024 * 1024, maxPixels: 40_000_000 }` and `targetEdge(kind: "gallery" | "status" | "writing") => 2048 | 2048 | 1600`.
- `sniffImage(bytes: Uint8Array): "jpeg" | "png" | "webp" | null` reads only the signature: `FF D8 FF`, `89 50 4E 47 0D 0A 1A 0A`, `RIFF` + 4 bytes + `WEBP`. The file name and the browser's `type` are never read on the server.
- `newObjectName(profileId, kind) => \`${profileId}/${kind}/${crypto.randomUUID()}.webp\``. The kind is the folder. The name is never taken from the upload.

### 5. Image library and EXIF removal (Requirement 4)

**Library: `sharp`**, added to `package.json` as a direct dependency at `^0.35.6` (the version Next.js already resolves). It is server only, so it adds no client JavaScript. `image-pipeline.ts`:

```ts
export async function processImage(bytes: Uint8Array, opts: { maxEdge: number }):
  Promise<{ data: Buffer; width: number; height: number }> {
  return sharp(bytes, { limitInputPixels: LIMITS.maxPixels, failOn: "error" })
    .rotate()                                   // apply EXIF orientation, then drop the tag
    .resize({ width: opts.maxEdge, height: opts.maxEdge, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })                       // sharp writes no EXIF, XMP or ICC unless asked
    .toBuffer({ resolveWithObject: true }) ...;
}
```

`sharp` keeps no metadata unless `keepMetadata` or `withMetadata` is called, and the pipeline never calls them. The re-encode to WebP also removes anything hidden in the original container. `limitInputPixels` refuses decompression bombs. A decode error or a pixel limit error maps to the same "this image cannot be used" message as a wrong type; the error name only is logged.

**Bundle size check (recorded in decision 023):** (a) before the first change, run `npm run build` on this branch and save the route table with first load JS per route; after the feature, run it again; the targets are no change for `/[handle]` beyond the tile and dialog client components (aim for under 3 kB gzipped) and new routes under the size of `/vouches/new`; (b) `sharp` and its `libvips` binary are not in any client chunk (checked with `grep -l sharp .next/static -r` returning nothing); (c) record the size of `node_modules/@img/sharp-*` for the Vercel (linux x64) install against the 250 MB function limit (the macOS arm64 install here is about 18 MB). The numbers go in the decision file; none are claimed here.

**Client downscale (`client-resize.ts`, Requirement 4.9 and assumption 8).** Before upload the browser decodes with `createImageBitmap(file, { imageOrientation: "from-image" })`, draws onto a canvas at the same target edge, and exports `canvas.toBlob("image/webp", 0.82)` (JPEG at 0.85 if WebP export is not supported). This keeps the upload small and also drops EXIF. It is an optimisation only: the server never trusts it and processes every file again. A file that still exceeds 3.5 MB after downscaling is refused in the browser with a translated message, and the server refuses it too. HEIC is not accepted; the file picker uses `accept="image/jpeg,image/png,image/webp"`.

### 6. Storage helpers and signed URLs (Requirements 4, 6)

`storage.ts` (server only; it takes the Server_Client of the current request, never the admin client):

```ts
export async function uploadImage(supabase, bucket: "public-media" | "private-media", path: string, data: Buffer): Promise<boolean>;
// upsert false, contentType "image/webp", cacheControl "300" for private files
export async function removeFiles(supabase, bucket, paths: string[]): Promise<void>; // logs the error name only
export function publicUrl(supabase, path: string): string;                           // public-media only
export async function signUrls(supabase, paths: string[]): Promise<Map<string, string | null>>;
export async function removeUnreferenced(supabase, profileId: string, kind: "gallery" | "status"): Promise<void>;
```

- **`signUrls`** calls `createSignedUrls(paths, 300)` once (a 300 second lifetime, the limit of Requirement 6.3) with the viewer's own session. A path the viewer may not read comes back with an error and maps to `null`, which the card shows as a neutral placeholder. The helper has no admin fallback.
- **`pathsToSign(rows)`** (pure, `profiles/media-paths.ts`) takes exactly the rows being displayed and returns the `details.image_path` of `gallery` and `status` rows only, after checking it is a string with three parts. It reads nothing but the rows it is given, so a URL can be made only for a row `page_items` returned (Requirement 6.2, Property 2).
- **`signPageMedia(rows)`** (`page-media.ts`) calls `pathsToSign` then `signUrls` and returns a `Map<item id, url | null>`. It runs after `getPageRows`, for the rows of the active tab plus the Update row. A prefetch request has no rows, so nothing is signed.
- **In the preview** the owner's session signs the URLs. This is safe because the rows are the ones `view_as` returned for the simulated viewer, and `pathsToSign` signs only those. The preview never shows a file the simulated viewer could not see.
- **Display.** Private images use `next/image` with `unoptimized`, or a plain `<img loading="lazy" decoding="async">`. They never go through `/_next/image`: the optimiser caches the result by URL, which would keep a private photo readable after the signed URL expires. A scan in `silence.test.ts` fails any `<Image` in `features/content` without `unoptimized`. Public covers are public already and use the same component for consistency.
- **Caches.** Every page that holds a signed URL (`/[handle]`, `/view-as`, `/gallery`, `/edit`) is `private, no-store` (see "Caching"). The service worker never stores a Supabase response or a `/object/sign/` or `token` URL (fact 10). Files are uploaded with `cacheControl: "300"` so a browser or CDN keeps one for at most 5 minutes.
- **Thumbnails.** One file per photo; the grid shows at most 6 photos (60 with `all=1`) with lazy loading. A second thumbnail file would need a change to the storage read policy (it matches `image_path` only), so it is not added. If the project is on a plan with Supabase image transforms, `createSignedUrls` could take a transform later (shortcut: one full size file per photo, upgrade when galleries are large).

### 7. Orphan files (Requirements 4.6, 5.9, 5.10, 9.7, 9.8)

Normal paths leave no orphan: the row insert fails then the new file is removed; a delete removes the row first and then the file; a replace removes the old file after the new row exists. Two cases remain: a crash between the file and the row, and a failed `remove`. `removeUnreferenced(profileId, kind)` lists `<profile>/<kind>/` (owner select policy allows it, limit 100), reads the owner's rows' `image_path` values, and removes files that no row references and that are older than one hour (so a concurrent upload is never removed). It runs best effort at the end of `uploadPhoto`, `saveUpdate`, `clearUpdate` and `deletePhoto`, never on page render.

### 8. Expiry and files (Requirement 9)

- An Update that expires stays as a row. Its photo stays referenced, so it is not an orphan. The existing storage policy makes the file unreadable to every non owner at the moment `expires_at` passes (fact 6, tested in file 22). The owner still sees the card, marked "Expired", with a one step "Set a new Update" button.
- The file is deleted when the Owner replaces or clears the Update (`planUpdateSave`, `planUpdateClear`). There is no scheduled job: deleting storage objects from SQL would leave the stored bytes behind, and a cron route needs the secret key, which `privacy.md` limits to two places. This is recorded in decision 025 as a deliberate limit: an expired, unreplaced Update photo remains in the owner's private folder, readable only by the owner.
- The Owner never edits `expires_at`. The expiry is counted by the Database from `created_at`, which an API caller cannot change (fact 2).

### 9. Content_Actions (Requirements 1, 3, 5, 8, 16)

All in `actions.ts`, `"use server"`, in the style of `vouches/actions.ts`: validate with the schema, `getActingContext()` (a `null` result returns the generic error), one Supabase call or one RPC for the Database change, errors through `logDbError` (scope and code only) and `mapDbError(error, "content")`, then `revalidatePath`. Every action returns `{ ok: true } | { ok: false; message: string }` or redirects on success.

| Action | Steps |
|---|---|
| `createPost(fd)` | Zod. If a cover file: sniff, `processImage(maxEdge 1600)`, upload to `public-media` `<acting>/writing/<uuid>.webp`. `create_content_item(p_owner, 'writing', {title, body, cover_image_path?}, 'public')`. On error remove the new cover. Redirect to `/p/<id>`. |
| `updatePost(fd)` | Zod. Read the owner's current row (acting is the owner or `notFound` result). Optional new cover as above. `update content_items set details = ... where id = ... and owner_profile_id = acting`. Remove the old cover only after success; remove the new cover on error. |
| `deletePost(fd)` | Zod. Read the owner's row, `delete ... where id and owner_profile_id`, then remove the cover. The ConfirmDialog is a client gate only; the action still checks ownership (Requirement 3.6). |
| `uploadPhoto(fd)` | Zod. File required. Pipeline (maxEdge 2048), upload to `private-media` `<acting>/gallery/<uuid>.webp`. `create_content_item(p_owner, 'gallery', {image_path, caption?}, audience, circleIds?)`. On error remove the file. Then `removeUnreferenced`. |
| `updatePhoto(fd)` | Zod. Caption by `update details`, audience by `set_item_audience(id, audience, circleIds)` in one call. Caption first, then audience; stop on the first error. |
| `deletePhoto(fd)` | Zod. Read `image_path` from the owner's row, delete the row, remove the file; if the removal fails log the error name and return ok (the row is gone, Requirement 5.9). |
| `saveUpdate(fd)` | Zod. Optional photo uploaded to `<acting>/status/<uuid>.webp`. Read the previous `image_path` of the owner's current Update. One `create_content_item(p_owner, 'status', {text, emoji?, place?, image_path?, expires_in?}, audience, circleIds?)`. The trigger replaces the old row in that same statement. On error remove the new file. On success remove the old file (`planUpdateSave`). |
| `clearUpdate()` | Read the previous `image_path`, delete the owner's `status` row, remove the file (`planUpdateClear`). |

Nothing in the actions touches `notifications`; none of the Database functions used creates one, and file 22 proves it (Requirement 18.2). The actions never read a circle name and pass only circle ids that the route's own circle list offered; the Database refuses a circle the owner does not own (`audience.circle_not_owned`).

### 10. Error_Map (Requirement 16.4)

`mapDbError(error, scope)` gets a third scope, `"content"`, with overrides searched first, like the vouch scope. New keys: `content.error.gone`, `content.error.invalid`, `content.error.circlesRequired`, `content.error.notAllowed`, `content.error.tooLarge`, `content.error.badImage`.

| Code | Text match | Result |
|---|---|---|
| PT403 | `acting.not_allowed` | `content.error.notAllowed` |
| PT404 | `content.not_found` | `content.error.gone` |
| PT422 | `content.circles_required` | `content.error.circlesRequired` |
| PT422 | `audience.circle_not_owned` | `content.error.circlesRequired` |
| PT422 | `content.immutable` | generic |
| 23514 | `content_items_details_valid` | `content.error.invalid` |
| 23514 | `content_items_image_path_owner`, `content_items_cover_image_path_owner` | `content.error.invalid` |
| 23505 | `content_items_one_status_uq` | generic (the trigger prevents it) |
| any other | | `error.generic` |

`tooLarge` and `badImage` come from the Upload_Pipeline, not the Database. `errors.test.ts` gets a row per case.

### 11. Content_Queries (Requirements 3, 5, 17)

`queries.ts` is the only file that names `content_items`.

- `getPostById(id)`: `from("content_items").select("id, owner_profile_id, details, created_at").eq("id", id).eq("content_type", "writing").maybeSingle()` with the request's Server_Client, so RLS and `can_view` decide. Returns null for a missing item, a non writing item and a hidden item alike.
- `getMyPostForEdit(id, acting)`, `getMyPhotos(acting, page)` (newest first, 24 per page, granted columns `id, details, created_at`), `getMyStatus(acting)` (`id, details, expires_at, created_at`). All filter on `owner_profile_id = acting`.
- `getPhotoAudiences(ids)`: one `item_audience` call per id in parallel (at most 24 per page). This is the only read of an audience or a circle id. A batch function would be a new migration, so it is not added (shortcut: one RPC per photo, upgrade when a page lists many photos). The audience of the Update is not read back, because every save asks for it again (assumption 5).

No file reads `item_circles`, `circles.private_name` or a member label.

### 12. Routes (Requirements 1, 2, 3, 5, 8, 13)

| Route | Group | Purpose |
|---|---|---|
| `/write` | `(app)` | Post_Editor for a new Post. |
| `/write/[id]` | `(app)` | Edit a Post, with delete. A bad uuid, a missing id and another profile's id all call `notFound()`. |
| `/gallery` | `(app)` | Upload form and the owner's photos (24 per page, `?page=`). Each photo has caption and audience editing (a native `<details>`) and delete. Circle choices come from `listCircles(acting)`, passed as `{ id, label }`. |
| `/p/[id]` | `(public)` | Post_Page. |
| `/edit`, `/business/edit` | `(app)` | Gain the Update_Control section (`#update`). |

**Post_Page.** `z.uuid()` parse else `notFound()`; `getPostById`; `getCardProfiles([owner])`; if either is null, `notFound()`. A missing post, a non writing id, a bad id and a post whose author has no profile all give the shared 404. It shows the title, the author linking to `/<handle>`, the date, the cover (if any) and the body in an element with `white-space: pre-wrap` and `overflow-wrap: anywhere`, as text. Metadata is `robots: { index: false, follow: false }` with a fixed title. No `loading.tsx` is added to `/p`, `/write/[id]` or `/gallery` (a `notFound()` must answer 404 before streaming starts, as for `[handle]`).

**Update_Control.** A form section: text, emoji, place, photo (`upload-form` with client downscale), audience (default `connections`, the one line of assumption 13 under it), expiry presets as radio inputs (24 hours selected), a Save button, and when an Update exists a summary (text, place, "Expires in 23h" or "Expired", audience note) with Clear and a "Set a new Update" button. Touch targets are `min-h-11`. The Update is in its own form, separate from the profile form.

### 13. Rows become sections (Requirements 10, 11, 12)

**`groupRows`** gains three groups next to the existing four: `writing`, `gallery`, `status`. Rows of those content types go to their own group; `content` keeps the stories and any other content type, and `top8`, `received` and `other` are unchanged. It is still one pass that drops, changes and reorders nothing (the Database orders the rows). `group-rows.test.ts` and `section-list.test.ts` are updated for the new keys.

**`SectionList`** (still the one shared file, decision 019) gets `SectionKey` values `writing`, `gallery`, `status`, a `media` prop (`ReadonlyMap<string, string | null>`), a `now` prop and two small per section options: `bare` (no `<h2>`, used for `status` because the Update card has no heading) and a list class (a grid for `gallery`). The heading titles for `writing` and `gallery` come from strings (`profile.tab.blog`, `profile.tab.gallery`). It passes `media.get(row.item_id)` and `now` to the renderer. Existing behaviour for `top8`, `received`, `content` and `other` is unchanged.

**`RendererProps`** gets two additive optional fields (decision 011 style): `imageUrl?: string | null | undefined` and `now?: string`. Renderers stay pure: plain props in, markup out, no data access.

**`RENDERERS`** gets `writing: PostCard`, `gallery: PhotoTile`, `status: UpdateCard`, each calling a view model:

- `toPostCard(row)` returns `{ id, title, excerpt (160 code points of `body`, with an ellipsis), date, coverUrl (public URL of `cover_image_path` or null), href: "/p/<id>" }`. Reads an allow list of `details` keys only.
- `toPhotoTile(row, url)` returns `{ id, caption, url }`. Never exposes `image_path`, `audience` or any id other than the item id.
- `toUpdateCard(row, url, now)` returns `{ text, emoji, place, url, left: TimeLeft, isOwner }`. `isOwner = row.audience !== null` (fact 7). The time left and the "Expired" mark are returned only when `isOwner`; for anyone else `left` is `{ kind: "none" }`, which is what the preview shows too (the simulated viewer is never the owner).

**`ProfileSections`** (in `features/profiles`) is the shared component:

```tsx
type Props = {
  tab: TabKey; all: boolean; tabHref: (tab: TabKey, all?: boolean) => string;
  groups: SectionGroups; profiles: ReadonlyMap<string, CardProfile>;
  media: ReadonlyMap<string, string | null>; now: string; lang: Lang;
  about: { bio: string | null; whatIDo: string[] };
  owner: { pageType: "person" | "business" } | null;   // null in the preview and for every other viewer
};
```

It renders, in order: the Update card (`SectionList sections=["status"]`), the tab `nav`, the panel for `tab`, then the stories group (`SectionList sections=["content"]`, kept visible so the preview does not lose what it shows today and so spec 08 has a place; the page passes `showEmpty=false`). The panel is:

| Tab | Content |
|---|---|
| `about` | `AboutPanel` (bio, "what I do" tags), moved out of `ProfileHeader`. |
| `gallery` | `SectionList sections=["gallery"]` over the first 6 gallery rows (the first 60 with `all`), then a See all link `?tab=gallery&all=1` when there are more than 6 and `all` is off. |
| `vouches` | `SectionList sections=["top8","received"]` exactly as the page uses today (headings and the owner prompt included). |
| `blog` | `SectionList sections=["writing"]`. |

An empty tab shows one neutral line (`profile.tab.empty`) for every viewer, whether it has zero rows or has rows the viewer cannot see, because the component only ever sees the rows `page_items` returned. Only when `owner` is set does an empty tab show its add prompt instead: gallery "Add your first photo" (link `/gallery`), blog "Write your first post" (link `/write`), vouches the existing `OwnerPrompt`. The tab bar always shows all four tabs.

**Tabs** (`tabs.ts`, `profile-tabs.tsx`): `TAB_KEYS = ["about","gallery","vouches","blog"]`; `parseTab(v)` accepts `string | string[] | undefined` and returns a valid key, `about` for anything else; `parseAll(v)` is true only for `"1"`. The nav is `<nav aria-label=...>` with a `<ul>` of `<Link prefetch={false}>`, `aria-current="page"` on the active link and `min-h-11`. The page's `tabHref` is `/${handle}?tab=...`; the preview's keeps the `viewer` parameter: `/view-as?viewer=<id>&tab=...`. The page still calls `getPageRows` once and filters the rows by group (decision 019). It also reads `searchParams.tab` and `searchParams.all` (the page's current `searchParams` type gains both).

**`ProfileHeader`** loses the bio and tags (they move to `AboutPanel`) and keeps the avatar, name, handle, place and counts. `PublicProfile` is otherwise unchanged. `public-profile.test.ts` and the header tests are updated. The preview page changes only to compute `media` and render `ProfileSections` instead of its own `SectionList`.

**Stories** are not changed: they stay on the Generic_Card.

### 14. Caching and routes in the shell (Requirement 13, 14)

What changes in `proxy.ts`:

- `APP_ROUTES` gains `/write` and `/gallery` (signed out redirect to `/sign-in?next=...`, and `no-store`).
- A new `isPostPath(pathname)` (`/^\/p\/[^/]+$/`) adds `Cache-Control: private, no-store` to `/p/<id>` responses, because the shared layout can differ for a signed in visitor. `/p/<id>` is not in `APP_ROUTES`, so it is not redirected.
- Profile paths and the preview are already `no-store`.

Elsewhere: `network-only.ts` gains `/write`, `/gallery` and `/p`; `robots.ts` gains `/write`, `/gallery` (with the `$`, `?` and `/` forms the file already uses); `proxy.test.ts`, `network-only.test.ts` and `robots.test.ts` get a case per route. `next.config.ts` gains the server action body limit (`experimental.serverActions.bodySizeLimit` set to `"4mb"`; the exact key name is checked against the Next 16 docs at build, Risk 1). A missing or hidden handle still gives the same 404 as before, because `getPublicProfile` and `notFound()` run first and nothing in this spec changes that order.

### 15. Shell navigation on a 360 px phone (Requirement 14.1, 14.2)

The nav today has Connections, Circles, Vouches, Edit, a Notifications placeholder and Search. It becomes: **Connections, Circles, Vouches, Search, More**. "More" is a native `<details>` whose `<summary>` is `min-h-11` and whose panel lists Gallery, Write, Edit and the Notifications placeholder, each `min-h-11` with `prefetch={false}`. The `<details>` has `key={pathname}` so it closes on a new request, and the active entry in More marks the summary with `aria-current`. This keeps the header at two rows on a 360 px phone. The five item bottom bar is not built.

### 16. Strings (Requirement 15)

New keys are added to `en.ts` and `sw.ts` together (the parity hook checks it) in these families: `nav.more`, `nav.gallery`, `nav.write`; `profile.tab.*` (about, gallery, vouches, blog, empty, nav label, seeAll, addPhoto, writeFirst); `post.*` (form labels, publish, save, delete, delete confirm, read more, by); `gallery.*` (upload, caption, audience labels and the circle picker label, empty, edit, delete confirm, placeholder when an image fails, close); `update.*` (title, text, emoji, place, photo, audience line, presets, set, clear, expires in `{n}`, expired, set new); `content.error.*` (the six keys of section 10). User text is never passed to `t()`. All new Swahili strings are listed in the pull request and in `DEVLOG.md`.

## Data Models

There is no new table or column. The only structural change is the check constraint in the Expiry_Migration.

```ts
type PostDetails    = { title: string; body: string; cover_image_path?: string };
type PhotoDetails   = { image_path: string; caption?: string };
type UpdateDetails  = { text: string; emoji?: string; place?: string; image_path?: string;
                        expires_in?: "24h" | "3d" | "1w" | "2w" };
// Object names: <profile id>/<kind>/<uuid>.webp, kind in writing (public-media), gallery, status (private-media)
// Profile tab: "about" | "gallery" | "vouches" | "blog" in ?tab=, and ?all=1 on the gallery tab
// Constants: upload ≤ 3.5 MB; pixels ≤ 40,000,000; edge 2048 (gallery, status) and 1600 (writing); WebP 82;
//            signed URL 300 s; gallery tab 6 photos (60 with all); Blog excerpt 160; owner gallery page 24
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

Properties 1 to 10 are about pure App code and are implemented with fast-check. The invariants about who can read what (stranger, expiry, one status, no API written expiry) live in the Database. The database property suite in `tests/property/` is not run in this spec (Requirement 19.7), so those invariants are listed after the properties as "Database invariants" and proven by pgTAP only.

Reflection: the title, body, caption, text and place bounds are one property over the shared cleaning helpers. The Update and Photo path properties (never delete the referenced file, sign only displayed rows) stay separate because they guard different failures. The "page renders exactly the rows" property covers the partition, the tab choice and the gallery cap together.

### Property 1: Cleaned text is within bounds and stable

For any string and any field of the Content_Schema (title, body, caption, Update text, place), parsing either fails or returns a value that is trimmed, has a length in code points inside the field's bounds, contains no control character (a newline is allowed only in the body and the caption), and parsing that value again returns the same value.

**Validates: Requirements 1.2, 1.3, 1.4, 5.4, 8.1, 8.2, 16.1**

### Property 2: An emoji field holds exactly one grapheme

For any string, the emoji field accepts it if and only if it contains exactly one grapheme cluster that is a pictograph, and an empty value is treated as absent.

**Validates: Requirements 8.2**

### Property 3: Every expiry preset stays within 14 days

For any value of the Expiry_Preset, `expiresInOf` returns undefined for `none` and otherwise one of `24h`, `3d`, `1w`, `2w`, and the interval of that value is at most 14 days and strictly more than zero.

**Validates: Requirements 7.4, 9.1**

### Property 4: Time left is derived only from the expiry and the owner

For any expiry (null or a time) and any current time, `timeLeft` is `none` when the expiry is null, `expired` when the expiry is not after now and `left` otherwise with a positive number of hours. For any Update row, `toUpdateCard` returns a time left or an expired mark only when the row carries an audience (the owner's view), and never for a row without one.

**Validates: Requirements 9.3, 9.5, 10.6**

### Property 5: Replacing an Update never deletes the file the new row uses

For any previous path (or none) and any new path (or none), `planUpdateSave` never lists the new path in the files to delete after success, lists the previous path exactly when it exists and differs from the new path, and lists only the new path to delete on failure.

**Validates: Requirements 4.6, 8.3, 8.4, 9.7**

### Property 6: Image type is decided by the bytes alone

For any byte sequence, `sniffImage` returns `jpeg`, `png` or `webp` if and only if the bytes start with that format's signature, whatever file name or claimed type accompanies them, and returns null for every other byte sequence including an empty one.

**Validates: Requirements 4.1, 4.2**

### Property 7: A processed image has no metadata and fits the target

For any valid JPEG, PNG or WebP image of any dimensions, with or without EXIF, GPS and colour profile data, `processImage` returns a WebP whose metadata holds no EXIF, no GPS data and no ICC profile, whose long edge is at most the target edge, and whose aspect ratio equals the input's within one pixel of rounding; an image already within the target is not enlarged.

**Validates: Requirements 4.3, 4.4, 9.6**

### Property 8: Signed URLs are made only for displayed Photo and Update rows

For any list of Page_Rows, `pathsToSign` returns only `details.image_path` strings of rows whose content type is `gallery` or `status` that are in the list, never a path of a story, a writing item, a vouch or a row not in the list, and every returned path has three parts.

**Validates: Requirements 6.1, 6.2, 6.7**

### Property 9: Any tab value resolves to one of the four tabs

For any query value (string, array of strings or undefined), `parseTab` returns one of `about`, `gallery`, `vouches`, `blog`; a valid key maps to itself and every other value maps to `about`; `parseAll` is true only for `"1"`.

**Validates: Requirements 11.2, 11.4**

### Property 10: The page renders exactly the rows the Database returned

For any list of Page_Rows, `groupRows` places every row in exactly one group, keeps the order, and adds or changes nothing; for any tab, the rows shown in the panel and the Update card are a subsequence of that list, no row appears twice, and the gallery panel shows exactly the first `min(n, 6)` gallery rows (the first `min(n, 60)` with `all`).

**Validates: Requirements 6.7, 10.3, 11.6, 12.5**

### Database invariants (pgTAP, file 22, no property run)

- A profile never has more than one `status` row, including after a replace through either insert path. **Validates: Requirements 8.3**
- A `status` expiry is null or exactly one of the four preset intervals after `created_at`, never more than 14 days, and a story is exactly 24 hours. **Validates: Requirements 7.2, 7.4**
- An API caller can neither write nor extend `expires_at`, on insert or update. **Validates: Requirements 7.5**
- An expired Update is visible to nobody but its owner through `can_view`, `page_items`, `view_as` and the storage select policy. **Validates: Requirements 7.10, 7.12, 9.4**
- A status photo is readable by a viewer only if `can_view` lets that viewer see the Update. **Validates: Requirements 7.12, 6.2**
- Creating, replacing or deleting a Post, Photo or Update creates no notification. **Validates: Requirements 8.7, 18.2**

## Error Handling

| Situation | Behaviour |
|---|---|
| Validation fails (any field) | Zod result is turned into a translated field error or the generic message; no storage or Database call is made. |
| Not signed in or not onboarded | The action returns the generic error. Pages are already gated by the `(app)` layout and the proxy. |
| File is not JPEG, PNG or WebP by its bytes, cannot be decoded, or exceeds the pixel limit | `content.error.badImage`; nothing is stored; the error name is logged. |
| File larger than 3.5 MB (also checked in the browser) | `content.error.tooLarge`; nothing is stored. |
| Storage upload fails | `error.generic`; no row is created. |
| Database call fails after the file was stored | The new file is removed, the Database code goes through `mapDbError(error, "content")`, and only the code and scope are logged. |
| Old file cannot be removed after a replace, clear or delete | The row change stands (Requirement 5.9). The error name is logged; `removeUnreferenced` removes the file on a later action. The Owner is not blocked and sees success. |
| Item missing, or not owned by the Acting_Profile | One generic "not found" result for both (Requirement 3.3), and `notFound()` on the edit pages. |
| `page_items` fails | The page shows the existing generic alert in place of the panel (as today). |
| Signed URL cannot be made, or the image fails to load | A neutral placeholder tile with no error detail (`onError` swaps to the placeholder in the client tile). |
| Post page for a missing id, non writing id, bad uuid or missing author | The shared 404, identical in all four cases. |
| Prefetch request to a profile page | No rows are read and nothing is signed; the response holds only the header. |
| Update expires while the page is open | The next render hides it from everyone except the owner, who sees "Expired". Nothing is polled. |
| Two replaces race | The Database keeps one status (unique index plus the trigger); the loser's old file is removed by `removeUnreferenced`. |

## Testing Strategy

PBT is applicable to the pure logic (Properties 1 to 10) and not to the rest: routes, forms, storage calls and database triggers are covered by example based, mock based, pgTAP and end to end tests.

**Property tests (fast-check, `tests/property/` is NOT used).** They live next to the code as `*.property.test.ts` files in `src/features/content/` and `src/features/profiles/`, run by `npm test` with fast-check's default of at least 100 runs each, so they are quick and are not the hours long database suite. Each is tagged with a comment `Feature: 06-writing-gallery-status, Property N: <title>`. Property 7 builds its images in memory with `sharp` (dimensions up to 300 px and a test target edge of 64 px, so 100 runs stay fast). One test per property; no PBT is written from scratch.

**Unit tests (Vitest):** the Content_Schema bounds and control characters with concrete cases; `expiresInOf` and `timeLeft` examples; `planUpdateSave` and `planUpdateClear` cases; `sniffImage` with real minimal files; the Error_Map rows for the content codes; the view models for a Post row, a Photo tile and an Update line; `RENDERERS` holds the three new keys and `lookupRenderer` resolves them; the page and the preview both import `ProfileSections` and no other file exports a section list; `parseTab`, `isPostPath`, `isAppRoute` and `isNetworkOnly` for the new paths; the robots list; actions with a mocked Supabase client (new file removed when the RPC fails, old file removed after success, a second profile's id refused, no secret key). `group-rows.test.ts`, `section-list.test.ts`, `registry.test.ts`, `public-profile.test.ts`, `reserved-handles.test.ts` and `errors.test.ts` are extended in place.

**Silence_Test (`src/features/content/silence.test.ts`, in the style of spec 05).** It scans `src/features/content`, `src/features/profiles/{tabs,profile-tabs,profile-sections,about-panel,media-paths,page-media}`, `src/app/(app)/write`, `src/app/(app)/gallery` and `src/app/(public)/p`, and fails on:

- `content_items` anywhere except `queries.ts` and `actions.ts`; `can_view`; `page_items` (only `profiles/page-rows.ts` may use it); `item_circles`, `private_name`, `member_label`, `show_member_label`, `story_views`, `notifications`;
- an import of `@/lib/supabase/admin` or the word `admin`; any `NEXT_PUBLIC_`; an import of `@/features/circles` under `src/features/content` (route files are exempt);
- `dangerouslySetInnerHTML`;
- `createSignedUrl` outside `storage.ts`; a `<Image` without `unoptimized` in `features/content`; the string `/_next/image` next to a private path;
- a `console.*` call that prints a message, text, caption, title, body, name or id (only an error name or code is allowed);
- a `<Link` without `prefetch={false}`.

The existing view as silence test keeps passing: the registry, `SectionList` and `groupRows` get no read, write, `fetch` or storage code.

**pgTAP.** File 22 as described in section 1, plus the extended counts in files 01 and 17 and a re-run of files 07, 11 and 15. Run with `supabase test db --linked` in groups (the pooler circuit breaker note in AGENTS.md). The advisor check follows the migrations: only the baseline warnings may remain.

**Storage checks against the hosted project** (temporary data, cleaned up, nothing left behind), as a script run by the developer and reported: an upload of kind `status` to `private-media` succeeds; an upload to the wrong bucket or kind is refused; an upload under another profile's folder is refused; a signed URL for a connections only Photo works for a connection and fails for a stranger; a signed URL made for an expired Update's photo fails for a connection; an expired signed URL (after its 300 seconds) fails; a deleted item's file is gone; the unreferenced file is removed by `removeUnreferenced`. The script reads `.env.local` without printing it.

**Playwright (360 px and 1440 px).** `/write`, `/write/<id>`, `/gallery` redirect to `/sign-in?next=...` signed out with `Cache-Control: private, no-store`; `/p/<id>` for a missing id and a non writing id gives the shared 404 and the same body; `/p/<bad>` gives the same 404; a seeded public post opens signed out; a signed out profile with public content shows only public sections and all four tabs; the tab links carry `?tab=`, `aria-current` and keyboard focus; an unknown `?tab=` shows About; the service worker caches no new route and no `/object/sign/` URL. A signed in flow is run only if a seeded demo login that exposes no secrets exists; otherwise the skip and the reason are recorded, as in specs 02 to 05.

**Commands:** `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` (with the bundle comparison), `npm run test:e2e`, pgTAP and the advisors. `npm run test:property` is not run.

## Dominic_Steps (Requirement 21 and the plan approvals)

1. **Approve the Expiry_Migration plan** in section 1 before it is applied. The developer stops and asks after writing the file and before `apply_migration` or `db push`.
2. **Confirm the changed assumption** (browser side downscale, 3.5 MB limit) and **the new dependency** `sharp`. If the answer is no, the fallback is a direct upload to Storage with a signed upload URL and a server side re-encode, which stores the unstripped original for a short time and needs a staging folder policy (a further migration), so it is not recommended.
3. **Demo content** (ask before touching `supabase/seed/`). The seed already inserts `content_items` through `pg` with the secret key. Needed: for Amina a Post with a cover, an Update ("Attending the Africa Rising Summit", place, photo, 1 day) and three Photos (public, connections, circle "the cabal" with Brian a member); invented or licence free images uploaded by the seed into `public-media` and `private-media` under Amina's folders. Dominic approves the list, then runs `npm run seed` and `npm run seed:verify` himself. Nothing is run against the hosted project without his approval.
4. **Read and approve the new Swahili strings** listed in the pull request. The second native speaker check stays open for launch.
5. **Merge** the pull request after the three reviewers' Critical and High findings are fixed. Only Dominic merges.

## Decisions to record (`docs/decisions/`)

- 023 Upload pipeline and image library (`sharp`, EXIF removal, 3.5 MB limit, client downscale, bundle size numbers).
- 024 Post route `/p/<id>`, why `p` needs no reserved handle, and `write` and `gallery` as top level routes.
- 025 Update expiry and status photo and place: why it reverses Spec 00 Requirement 11.14 for `status`, the `details.expires_in` preset, the 14 day cap in the Database, and no scheduled file cleanup.
- 026 Signed URLs and caches: 300 seconds, viewer session only, never through `/_next/image`, `no-store` pages, and the owner session signing in the preview.
- 027 Profile tabs and the shared `ProfileSections` (stories kept below the panel until spec 08).
- 028 Owner gallery reads: one `item_audience` call per photo, 24 per page.

## Cut list (first to last, if time runs short)

1. The "Show older photos" paging of `/gallery` beyond the first 24 (keep the newest 24).
2. The larger photo dialog (tiles then link to nothing; the grid still works).
3. Post excerpts in the Blog tab (show titles and dates only).
4. `removeUnreferenced` (the failure paths still leave no orphan in normal use).
5. The "More" menu (fall back to wrapping pills).
6. The `all=1` See all view (keep the cap of 6).
7. The Update photo (before the expiry), then the place (before the photo), as Requirement 9.9 says. The plain text Update with its preset expiry is built first.

Never cut: the Expiry_Migration pgTAP file, the signed URL rules, the silence test, EXIF removal, the three reviews.

## Risks and open points

1. **Upload size on the host.** The 3.5 MB limit and the `serverActions.bodySizeLimit` key rest on the Next.js default (1 MB) and the Vercel request body limit (about 4.5 MB). They were not verified in this repository. The developer checks the Next 16 option name and the current Vercel limit when the first upload task starts and records the result in decision 023. If the limits differ, only the constants in `image.ts` and `next.config.ts` change.
2. **Signed URL caching by the storage CDN.** An expired signed URL must fail. This is checked in the hosted storage script; if a cached response survives, the lifetime and the `cacheControl: "300"` value are the controls to lower.
3. **`page_items` returns `expires_at` to every viewer.** The App shows the time left to the owner only. A viewer already sees the item, so the expiry reveals only when it will disappear. No circle or audience information is involved. Accepted.
4. **Stories now appear on the profile page.** Both the page and the preview render the `content` group (stories) below the tab panel. Nothing creates stories until spec 08, so no story appears yet; spec 08 gives stories their own place.
5. **Orphan files after a crash or a failed removal** stay readable only by their owner until the next content action removes them. No scheduled job is added (decision 025).
6. **One `item_audience` call per photo** on `/gallery` (24 per page) is wasteful. A batch function would be a migration, which is not justified by a real gap.
7. **The `/p/<id>` page reads `content_items` by id directly.** The Database decides through RLS. This is not the profile page, so decision 019's one `page_items` call rule does not apply, and the silence test limits the read to `queries.ts`.
8. **The legal question.** `docs/LEGAL.md` already records the abuse and reporting gap for photos and posts. The 18 plus rule and the Terms do not yet mention user uploads. The developer reports this in the pull request and recommends one Terms line; changing the Terms text is deferred to Dominic (Requirement 18.4).
