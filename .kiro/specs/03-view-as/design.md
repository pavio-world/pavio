# Design Document

## Overview

Spec 03 builds the screen that lets the owner of a page preview that page as another viewer would see it. It adds:

- a View as link on your own profile page (`/[handle]`), shown under the same condition as the edit link;
- the Preview_Screen at `/view-as?viewer=<uuid>`, with a sticky Preview_Banner, a Viewer_Picker, the page header, and the page sections;
- the pure logic around one database call, `public.view_as(p_owner_profile_id, p_simulated_viewer)`: viewer options, viewer validation, row grouping, preview state, banner text;
- a section renderer registry in `src/features/view-as/` with a Generic_Card fallback, so later specs add one renderer and change nothing else;
- route list, cache, robots and translation changes for the new route.

There is **no migration and no pgTAP test** (Req 21, 24.6). `view_as`, `private.page_items`, `my_relationships`, `circles` and `circle_members` already exist and are enough. The database stays the only place that decides what a viewer may see. The app adds no visibility rule, no second SQL function for visibility, no use of the secret key, and no write of any kind.

### Key design decisions

| Decision | Choice | Why |
|---|---|---|
| Route | `/view-as?viewer=<uuid>` in `(app)`. The owner is always the Acting_Profile from `getActingContext()`. No owner id in the URL. | Decision a, Req 2.8. `view-as` has a hyphen, so it never matches the handle format and needs no reserved handle (Req 2.6, 2.7). |
| One database call | `supabase.rpc("view_as", ...)` once per render, through the Server_Client. | Req 8.1. The preview never decides visibility. |
| Viewer validation | Pure `resolveViewer(raw, options)`. The id passed to `view_as` is always taken from a matching Eligible_Viewer option, never from the raw string. | Req 6. `view_as` accepts any uuid as the stand-in viewer (privacy review 00). |
| Picker control | A plain HTML `GET` form with a native `<select name="viewer">` and a submit button. A second `<select>` with no `name` narrows the list to a circle. | Works without JavaScript, one 44 px control, only `viewer` ever reaches the URL (Req 17.4). |
| Circle filter | Client state only. The server sends circle labels, opaque keys (`c0`, `c1`, ...) and member profile ids that are already Eligible_Viewers. No circle uuid reaches the browser or comes back. | Req 5.1, 5.7, 6.8, 17.4. Req 6.8 is met by never sending a circle id. |
| Registry | `RENDERERS` map in `registry.ts`, empty in this spec. `lookupRenderer` returns the entry or the Generic_Card. | Req 10. A later spec adds one entry (section "Section renderer registry"). |
| Header | Extract the header block of `public-profile.tsx` into `ProfileHeader`, used by both the profile page and the preview. | Req 12.1, 12.3: the same fields and the same empty value rules, by construction. |
| Relationship button | A separate `DisabledRelationshipButton` (a disabled `Button` plus a short note). It never imports `relationship-button.tsx`. | Decision b, Req 14.2, 14.3. That component imports the write actions. |
| Read only | No write action is imported by anything under `src/features/view-as/` or the route. A source scan test enforces it. | Req 14.2, 17.2, 22.10. |
| Errors | One Error_Map row for `PT403 view_as.not_owner`. Everything else is `error.generic`. Relationships are read first, so two errors can never show together. | Req 3.6, 15.5, 15.8, 20.4. |

## Architecture

### Request flow for `/view-as`

```mermaid
flowchart TD
  A[Request /view-as?viewer=...] --> P[proxy.ts: session, x-pathname, CSP]
  P --> S{signed in?}
  S -- no --> R[redirect /sign-in?next=path+query]
  S -- yes --> NS[Cache-Control private, no-store]
  NS --> L[app layout: onboarding gate, acting profile switcher]
  L --> G[page.tsx server component]
  G --> C[getActingContext: owner = acting profile]
  C -- null --> O[redirect /onboarding]
  C --> REL[getMyRelationships acting.profileId]
  REL -- error --> E1[error shell: message and Leave preview, no view_as call]
  REL --> OPT[buildViewerOptions]
  OPT --> RES[resolveViewer raw viewer param]
  RES --> PAR
  subgraph PAR [in parallel, as the user]
    V[view_as owner, viewerId or null]
    H[getPublicProfile acting.handle and relationship_counts]
    PD[picker data: circles and circle_members]
  end
  V --> N[getDisplayNames for vouch author and subject ids]
  PAR --> ST[previewState]
  N --> ST
  ST --> UI[banner, picker, notice, header, disabled button, sections]
```

`view_as` is called after `resolveViewer`, because the stand-in viewer id depends on it. The relationship read comes first and is not repeated. If it fails, `view_as` is never called (Req 6.9).

### One call, one question

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as page.tsx (server)
  participant D as Postgres
  B->>S: GET /view-as?viewer=U
  S->>D: my_relationships(acting) as the user
  D-->>S: rows
  S->>S: options = buildViewerOptions(rows, acting.type)
  S->>S: resolved = resolveViewer(U, options)
  S->>D: view_as(acting, resolved id or null)
  D->>D: acts_as(owner), then private.page_items(owner, viewer)
  D-->>S: rows (every row passed private.can_view for that viewer)
  S->>D: profiles.select(id, display_name).in(ids from vouch rows)
  S-->>B: HTML (no row dropped, added, changed or reordered)
```

### Layering

- `src/app/(app)/view-as/`: thin route files. They read, compose and render.
- `src/features/view-as/`: pure logic, one server-only query file, display components, the registry.
- `src/features/view-as/picker/`: the only place that reads or shows circle names or members (Req 22.10).
- `src/lib/supabase/errors.ts`: the Error_Map. `src/lib/validation.ts`: `uuidSchema`.
- Database: unchanged.

## Components and Interfaces

### Folder layout (every file this spec creates or changes)

```
src/
  app/
    (app)/view-as/page.tsx              NEW  Preview_Screen (server component, noindex)
    (app)/view-as/loading.tsx           NEW  translated loading state
    (public)/[handle]/page.tsx          EDIT pass viewAsHref next to editHref
    robots.ts                           EDIT disallow "/view-as" (+ robots.test.ts NEW)
  proxy.ts                              EDIT APP_ROUTES gets "/view-as" (+ proxy.test.ts cases)
  lib/pwa/network-only.ts               EDIT prefix "/view-as" (+ network-only.test.ts cases)
  lib/supabase/errors.ts                EDIT one row (+ errors.test.ts row)
  config/strings/en.ts, sw.ts           EDIT new viewAs.* keys (same set in both)
  features/
    profiles/
      profile-header.tsx                NEW  extracted from public-profile.tsx
      public-profile.tsx                EDIT uses ProfileHeader, adds the View_As_Entry
    view-as/
      types.ts                          NEW  ViewAsRow, ViewerOption, SimulatedViewer, SectionGroups, PreviewState
      options.ts                        NEW  buildViewerOptions (pure) (+ test)
      resolve-viewer.ts                 NEW  resolveViewer, simulatedViewerId (pure) (+ test)
      group-rows.ts                     NEW  groupRows (pure) (+ test)
      registry.ts                       NEW  RENDERERS, lookupRenderer, SectionRenderer type (+ test)
      excerpt.ts                        NEW  excerptOf, formatCardDate (pure) (+ test)
      story-label.ts                    NEW  storyLabelText (pure) (+ test)
      banner.ts                         NEW  bannerParts, bannerText (pure) (+ test)
      preview-state.ts                  NEW  previewState (pure) (+ test)
      error-key.ts                      NEW  viewAsErrorKey (pure) (+ test)
      queries.ts                        NEW  getViewAsRows, getDisplayNames (server only)
      generic-card.tsx                  NEW  Generic_Card (+ markup test)
      section-list.tsx                  NEW  headings, empty lines, registry lookup (+ markup test)
      preview-banner.tsx                NEW  sticky banner
      disabled-relationship-button.tsx  NEW  disabled button and note (+ markup test)
      picker/
        circle-filter.ts                NEW  buildCircleFilter (pure) (+ test)
        picker-data.ts                  NEW  server only: circles and circle_members reads
        viewer-picker.tsx               NEW  client component (+ markup test)
      silence.test.ts                   NEW  source scan (Req 22.10)
tests/e2e/view-as.spec.ts               NEW  signed out gates
docs/decisions/011, 012, 013            NEW
```

### 1. Reaching the preview (Req 1)

`src/app/(public)/[handle]/page.tsx` already sets the edit link with this check:

```ts
if (ctx.acting.profileId === profile.id) editHref = profile.type === "person" ? "/edit" : "/business/edit";
```

The same condition now also sets `viewAsHref = "/view-as"`. Both values come from the one `getActingContext()` result, never from the cookie directly (Req 1.5). A managed profile that is not the Acting_Profile gets neither link (Req 1.2). A signed out visitor and a user who is not onboarded have no `ctx`, so neither link is set (Req 1.3). A business manager acting as the business gets both (Req 1.4).

`PublicProfile` gets one new prop, `viewAsHref: string | null`. It renders, next to the edit link, `<Button asChild variant="link"><Link href={viewAsHref}>{t("viewAs.entry", lang)}</Link></Button>`. The `link` variant is `h-11`, so the target is 44 px (Req 1.6). Nothing else on the page changes for anyone else (Req 1.7).

**Header extraction.** `public-profile.tsx` today renders `<main>`, the header block (avatar, name, handle, category and location, bio, tags, counts), then the button and edit link. The header block moves unchanged into `ProfileHeader({ profile, counts, lang })` in `src/features/profiles/profile-header.tsx`. `PublicProfile` becomes `<main>` + `ProfileHeader` + button + links. The Preview_Screen renders the same `ProfileHeader`. The `Profile` type stays derived from `getPublicProfile`. The `/amina` and `/kahawacorner` Playwright tests already cover the page and must still pass.

### 2. The route (Req 2, 3, 18)

| File | Change |
|---|---|
| `src/proxy.ts` | `APP_ROUTES` gets `"/view-as"`. The existing prefix match covers `/view-as/anything`. A signed out request redirects to `/sign-in?next=<encoded path and query>`. A signed in response gets `Cache-Control: private, no-store`. |
| `src/lib/pwa/network-only.ts` | `NETWORK_ONLY_PREFIXES` gets `"/view-as"`. |
| `src/app/robots.ts` | `disallow` gets `"/view-as"`. |
| `src/app/sitemap.ts` | Unchanged. A test asserts it lists no `/view-as` (Req 18.3). |
| Reserved handles | None. `view-as` does not match `^[a-z][a-z0-9_]{2,29}$`, so `reserved-handles.test.ts` passes without change (Req 2.6, 2.7). |

`page.tsx` exports `metadata = { title: "Pavio", robots: { index: false, follow: false } }`: a static title with no name in it (Req 2.4). The `(app)` layout already redirects a user who is not onboarded to `/onboarding` (Req 2.5) and sends users with no profile there too. `getActingContext()` returning `null` in the page also redirects to `/onboarding` (Req 3.4). The owner is `ctx.acting.profileId`. The page reads no owner id from the URL, a form or a body (Req 2.8).

**Switching the acting profile (Req 3.5).** `switchActingProfile` sets a cookie in a server action, and Next re-renders the open page. The page then reads the new Acting_Profile, rebuilds the options for it and validates the `viewer` parameter again. A `viewer` id that was valid for the old profile is usually not eligible for the new one, so the preview falls back to "A stranger" and shows the notice of Req 6.4. That is the intended behaviour.

**Loading state (Req 15.4).** `loading.tsx` is an async server component. It reads the Interface_Language and renders `<p role="status">` with `t("viewAs.loading", lang)`. There is no `notFound()` on this route, so a `loading.tsx` is safe here, unlike under `[handle]`. The first build confirms that the async fallback compiles.

### 3. Types (`src/features/view-as/types.ts`)

The generated types in `src/lib/supabase/types.ts` describe `view_as` imperfectly: `Args.p_simulated_viewer` is `string` although the function accepts null, and every `Returns` field is non-null although `audience`, `details`, `body`, `top8_position`, `expires_at` and the story label fields are null in many rows. The design uses its own row type with the nulls spelled out:

```ts
type Enums = Database["public"]["Enums"];

export type ViewAsRow = {
  section: string;                         // 'content' | 'top8' | 'received'; treated as an open string
  item_id: string;
  content_type: Enums["content_type"] | null;
  author_profile_id: string;
  subject_profile_id: string | null;
  audience: Enums["audience"] | null;      // never shown (Req 9.6, 11.3)
  details: unknown;                        // jsonb; read only by excerptOf
  body: string | null;
  top8_position: number | null;
  created_at: string;
  expires_at: string | null;
  story_label_kind: Enums["story_label_kind"] | null;
  story_label_text: string | null;
};

export type ViewerKind = "stranger" | "connection" | "follower";

export type ViewerOption = {
  profileId: string;
  kind: "connection" | "follower";
  displayName: string;
  handle: string;
};

export type SimulatedViewer = { kind: "stranger" } | ViewerOption;

export type SectionGroups = { content: ViewAsRow[]; top8: ViewAsRow[]; received: ViewAsRow[]; other: ViewAsRow[] };

export type PreviewState =
  | { kind: "error"; messageKey: StringKey; viewer: SimulatedViewer | null }
  | { kind: "empty"; viewer: SimulatedViewer; groups: SectionGroups }
  | { kind: ViewerKind; viewer: SimulatedViewer; groups: SectionGroups };
```

Assigning the generated `Returns` rows to `ViewAsRow[]` type checks without a cast, because a non-null field fits a nullable one. The one cast is on the argument:

```ts
// shortcut: generated Args types the stand-in viewer as string; the function accepts null for a stranger.
p_simulated_viewer: viewerId as string,
```

with `viewerId: string | null`. `ViewAsRow` has no field for a circle id, a circle name or `hidden_by_subject`, because `view_as` returns none of them.

### 4. Viewer options and validation (Req 4, 6)

**`buildViewerOptions(rows: RelationshipRow[], actingType): ViewerOption[]`** (pure; `RelationshipRow` is a type-only import from `relationships/queries`, as `group.ts` does):

1. Keep a row when `type === "connection" && status === "accepted"` (kind `connection`), or when `actingType === "business" && type === "follow" && direction === "incoming"` (kind `follower`).
2. Drop every other row: pending, declined, outgoing follows, and incoming follows for a person page (Req 4.2 to 4.4).
3. Map to `{ profileId: other_profile_id, kind, displayName: other_display_name, handle: other_handle }`.
4. Keep the first row per `profileId` (Req 4.6).
5. Sort by `displayName` with `localeCompare(b, "en")`, then by `profileId` (Req 4.6).

The Acting_Profile's own id and the other managed profiles' ids never appear, because no relationship row of the Acting_Profile names them (Req 6.7).

**`resolveViewer(raw: unknown, options): { viewer: SimulatedViewer; invalid: boolean }`** (pure):

| `raw` | Result |
|---|---|
| `undefined` or `""` | `{ stranger, invalid: false }` |
| anything that is not a string, or a string that fails `uuidSchema`, including an array from a repeated parameter | `{ stranger, invalid: true }` |
| a uuid that equals no option's `profileId` (compared in lower case) | `{ stranger, invalid: true }` |
| a uuid that equals an option's `profileId` | `{ viewer: thatOption, invalid: false }` |

The returned viewer is the option object from the list, so the id that later reaches the database is the database's own value, never the raw input. `""` is treated as absent because the plain GET form sends `?viewer=` for the "A stranger" choice. `simulatedViewerId(viewer): string | null` returns `null` for a stranger and `viewer.profileId` otherwise. It is the only thing the page passes to `getViewAsRows` (Req 6.5). The notice for an invalid value is the same string whether the uuid matches no profile or a profile that is not eligible (Req 6.6).

The rule "any other signed in person sees what a signed out visitor sees" holds in the database (`private.can_view` treats an unrelated viewer and null alike for public items), so "A stranger" with a null id covers both. One exception is stated in the requirements (Conflict 8): the subject of a vouch always sees it. The preview shows the database's answer, so it is correct there too.

### 5. The single call to `view_as` (Req 8, 16)

`src/features/view-as/queries.ts` is `server-only`:

```ts
export type ViewAsResult = { ok: true; rows: ViewAsRow[] } | { ok: false; messageKey: StringKey };

export async function getViewAsRows(ownerId: string, viewerId: string | null): Promise<ViewAsResult>;
export async function getDisplayNames(ids: readonly string[]): Promise<Map<string, string>>;
```

- `getViewAsRows` creates the client with `createClient()` from `src/lib/supabase/server.ts` and calls `rpc("view_as", { p_owner_profile_id: ownerId, p_simulated_viewer: viewerId as string })`. On error it calls `logDbError("view-as.rows", error)` and returns `{ ok: false, messageKey: viewAsErrorKey(error) }`.
- `getDisplayNames` runs one query, `from("profiles").select("id, display_name").in("id", ids)`, on the public columns only (decision g, Req 8.6). The ids are the distinct `author_profile_id` and `subject_profile_id` values of `top8` and `received` rows. On error it logs the code and returns an empty map, so a name falls back to a placeholder and the row still renders (Req 8.8). `shortcut: .in() puts the ids in the URL, which holds about 150 uuids; chunk the ids or use a function if one page can pass that.`
- Nothing in `view-as/` calls `can_view`, `page_items`, `story_label` or `record_profile_view`, and nothing selects from `content_items`, `vouches`, `item_circles` or `story_views` (Req 8.3, 17.2). `silence.test.ts` checks this.
- The page reads the header fields through the existing `getPublicProfile(acting.handle)` and `getRelationshipCounts(acting.profileId)` (Req 12.3). It does not read them from the rows (Req 8.7). If `getPublicProfile` returns no row, the page shows the generic error state.

`view_as` is `stable` and so are `private.page_items`, `private.can_view` and `private.story_label`. Postgres therefore rejects any data change inside them (Req 17.3). The privacy review confirms this against the live definitions.

### 6. Rows become sections (Req 9)

`groupRows(rows: readonly ViewAsRow[]): SectionGroups` (pure) walks the rows once, pushes each into `content`, `top8`, `received`, or `other` by `section`, and keeps the order `view_as` returned (the function already orders by section, `top8_position`, `created_at desc`, `item_id`). `content.length + top8.length + received.length + other.length` always equals `rows.length`. No row is filtered, edited or reordered (Req 8.4, 9.5).

`SectionList({ groups, names, lang })` (server component) renders, in order `content`, `top8`, `received`:

- a `<section aria-labelledby>` with an `<h2>` from `viewAs.section.content`, `viewAs.section.top8`, `viewAs.section.received`, always shown (Req 9.3);
- an empty section shows `<p>{t("viewAs.empty", lang)}</p>` under its heading (Req 15.1, 15.3). A section with rows shows a `<ul>` with one `<li>` per row. Nothing says how many rows were hidden, so a private item and a missing item look the same;
- a fourth section for `other`, with `viewAs.section.other`, rendered only when it has rows, each through the Generic_Card (Req 9.4).

Each row is rendered by `lookupRenderer(row.section, row.content_type)`. The `audience` field is never read (Req 9.6).

### 7. Section renderer registry (Req 10)

`src/features/view-as/registry.ts`:

```ts
export type RendererProps = {
  row: ViewAsRow;
  lang: Lang;
  authorName: string | null;    // resolved from public profile columns, null when unknown
  subjectName: string | null;
};
export type SectionRenderer = (props: RendererProps) => ReactNode;

export type RegistryKey = "writing" | "gallery" | "status" | "story" | "top8" | "received";
export type Registry = Partial<Record<RegistryKey, SectionRenderer>>;

export const RENDERERS: Registry = {};   // Spec 03 registers nothing; the Generic_Card covers every key

export function lookupRenderer(
  section: string,
  contentType: ViewAsRow["content_type"],
  registry: Registry = RENDERERS,
): SectionRenderer;                      // registry entry, else GenericCard
```

The key is the content type for rows in the `content` section, and the section name for `top8` and `received`. Any other combination has no key and gets the Generic_Card. The `registry` parameter exists so a unit test can pass a registry with one entry and prove both the hit and the fallback without changing `RENDERERS`.

**How a later spec adds a renderer** (this goes into decision 011):

1. Write a component in its own feature folder, typed `SectionRenderer`: plain props, no fetching, no Supabase client, no Server_Action, no `audience`.
2. Add one line to `RENDERERS` in `registry.ts`, for example `writing: WritingCard`.
3. Nothing else changes. The route, `groupRows`, `SectionList` and the picker stay as they are. The real profile page can import the same component.

**Known limit.** A gallery or story renderer needs a signed image URL, and a renderer may not fetch. The spec that builds them adds an optional field to `RendererProps` (for example `media`) that the page fills in beforehand. Adding an optional field changes no existing renderer. `shortcut: RendererProps carries only row, language and two names; extend it additively when the first image renderer arrives.`

**Generic_Card** (`generic-card.tsx`, a pure server component) renders an `<article>` with:

- the type name: `viewAs.type.writing | gallery | status | story` for a content row, `viewAs.type.top8` and `viewAs.type.received` for vouch rows, `viewAs.type.other` otherwise;
- the date from `formatCardDate(created_at, lang)`: `Intl.DateTimeFormat` with `dateStyle: "medium"` and `timeZone: "Africa/Nairobi"`, inside `<time dateTime>`. `shortcut: one fixed zone because no per user time zone is stored; upgrade when profiles get a time zone.`
- for a `top8` row, `viewAs.card.about` plus `subjectName`; for a `received` row, `viewAs.card.from` plus `authorName`; a null name shows `viewAs.card.unknownName` (Req 8.8);
- the excerpt, as plain text in `<p class="whitespace-pre-line break-words">`;
- the Story_Label, when present (section 9).

**`excerptOf(row, max = 140): string | null`** (pure) reads an allow list, never the whole `details`:

| Row | Source |
|---|---|
| `content` + `writing` | `details.title` |
| `content` + `gallery` | `details.caption` |
| `content` + `status` | `details.text` |
| `content` + `story` | `details.text` |
| `top8` and `received` | `body` |
| anything else | `body` when it is a string, else nothing |

A source value that is not a non empty string after trimming gives `null`. A longer value is cut at `max` code points (using `Array.from`) and ends with `…`. `image_path`, `cover_image_path`, `background`, `emoji` and every other key are never read, so no storage path, signed URL, raw JSON or HTML reaches the page (Req 10.7, 10.10). React escapes the text, and `react/no-danger` is an error in this repo.

### 8. Stories and labels (Req 11)

`storyLabelText(row, lang): string | null` (pure):

| `story_label_kind` | Result |
|---|---|
| `member_label` | `story_label_text` when it has non blank text, else `null` |
| `only_for_you` | `t("viewAs.story.onlyForYou", lang)` |
| `shared_with_you` | `t("viewAs.story.sharedWithYou", lang)` |
| `null` | `null` |

The app computes no label (Req 11.7), applies no expiry rule (the database does not return an expired story to anyone but its owner, Req 11.6) and shows no audience, circle id, private circle name or circle list (Req 11.3, 11.4). A `member_label` is the text the owner chose to show members. It is not the private name.

### 9. Preview state and banner (Req 13, 15)

**`previewState(input)`** (pure) returns the state the screen renders from, and nothing else decides what to draw:

| Input | Result |
|---|---|
| `{ viewer, errorKey }` | `{ kind: "error", messageKey: errorKey, viewer }` |
| `{ viewer, rows: [] }` | `{ kind: "empty", viewer, groups: groupRows([]) }` |
| `{ viewer, rows }` with rows | `{ kind: viewer.kind, viewer, groups: groupRows(rows) }` |

The screen shows the banner and the picker in every state that has a viewer. It shows the header and the three headings in every state except `error`. The `empty` state looks like any state with empty sections: header, banner, picker, and the empty line under each heading, and no error (Req 15.2). In the `error` state the message sits in `<p role="alert">` in place of the sections, and the banner and picker stay (Req 15.5, 15.6).

If `getMyRelationships` throws, the page has no options and no viewer. It renders only the "Leave preview" link and `<p role="alert">` with `error.generic`, logs through `logDbError("view-as.relationships", e)`, and never calls `view_as` (Req 6.9, 15.5). `getMyRelationships` throws the raw error, so the page catches it. The existing function is left alone.

**`bannerParts(viewer, lang): { prefix: string; who: string }`** (pure) returns `t("viewAs.banner.prefix", lang)` and either `t("viewAs.banner.stranger", lang)` or `viewer.displayName`. `bannerText` joins them with a space. There is no placeholder syntax in `t()`, so the sentence is a prefix and a name. The Swahili prefix "Unahakiki kama" reads naturally before a name or "mgeni". The banner shows the display name as plain text and nothing about circles (Req 13.8).

**`PreviewBanner`** (`preview-banner.tsx`):

- `<section aria-label={t("viewAs.banner.label", lang)}>` (a labelled region), `sticky top-0 z-20`, a 2 px brand blue border, `bg-surface-subtle` at 95% with a light backdrop blur (the design system allows glass on the View as bar), an eye icon from `lucide-react` (`aria-hidden`), then the text, so the banner differs from the page by more than colour (Req 13.6);
- `<p>`: the prefix, then the name in `<strong>`;
- `<p class="text-sm">` with `viewAs.banner.note` (Req 13.9);
- "Change viewer": `<a href="#viewer-picker">`. The picker form has `id="viewer-picker"`, `tabIndex={-1}` and `scroll-mt-24`, so the anchor moves focus to it and the sticky bar does not cover it (Req 13.4);
- "Leave preview": a `Link` to `/${acting.handle}` (Req 13.5). It uses `Button asChild`, 44 px.

There is no dismiss control (Req 13.7). Inline `style` attributes are not used anywhere, because the CSP blocks them. Tailwind classes only.

### 10. The disabled relationship button (Req 12.6, 14)

`DisabledRelationshipButton({ pageType, lang })`: a `<Button type="button" disabled aria-describedby="preview-button-note">` and `<p id="preview-button-note">`. The label is `relationship.button.connect` on a person page and `relationship.button.follow` on a business page. The note is `viewAs.button.note`. The label, the disabled state and the note are the same for every Simulated_Viewer, whatever that viewer's relationship with the Owner (Req 14.6). It is never hidden. It imports no action and no `relationship-button.tsx`. An enabled relationship button anywhere in the Preview_Screen is a violation (Req 14.7).

### 11. The picker (Req 4, 5, 7)

**Server data.** `picker/picker-data.ts` (`server-only`) is the only module outside `features/circles` that imports `@/features/circles/queries`. It reads:

1. `listCircles(actingId)` (existing): the Owner's circles, with `id`, `private_name`, `is_all_followers`. The `circles` select policy limits rows to the Acting_Profile.
2. One query for all ordinary circles at once: `from("circle_members").select("circle_id, member_profile_id").in("circle_id", ids)`. The `circle_members` select policy allows only the circle owner to read. This avoids calling `getMembers` once per circle.

If either read fails, it logs the code, returns no circles, and the page shows the picker without the Circle_Filter. The preview itself still works.

**`buildCircleFilter(circles, members, options, allFollowersLabel): CircleFilterEntry[]`** (pure), with `CircleFilterEntry = { key: string; label: string; memberIds: string[] }`:

- `key` is `c0`, `c1`, ... by position. No circle uuid is sent to the browser.
- `label` is `allFollowersLabel` (the translated `circles.allFollowers`) for the all followers circle, and `private_name` for the others (Req 5.3).
- `memberIds` for an ordinary circle are its members who are Eligible_Viewers (Req 5.4). For the all followers circle they are the ids of the `follower` options, because the database stores no `circle_members` rows for it (Req 5.5).
- Every circle is listed, including one with no eligible member, so the "no one here yet" line can show (Req 5.8).

**`ViewerPicker`** (`picker/viewer-picker.tsx`, `"use client"`, props `options`, `circles`, `selectedId: string | null`, `showNotice: boolean`, `lang`). It is a client component only for the filter state. It renders:

```
<form method="get" action="/view-as" id="viewer-picker" tabIndex={-1} aria-labelledby="viewer-picker-legend">
  <fieldset>
    <legend id="viewer-picker-legend">{viewAs.picker.legend}</legend>
    <p>{viewAs.picker.strangerNote}</p>                        // Req 4.9
    {options.length === 0 && <p>{viewAs.picker.noViewers}</p>}   // Req 4.12, a separate string
    {circles.length > 0 && (
      <label for="circle-filter">{viewAs.picker.circleLabel}</label>
      <select id="circle-filter">  // no name attribute: never submitted
        <option value="">{viewAs.picker.circleAll}</option>
        {circles.map(c => <option value={c.key}>{c.label}</option>)}
      </select>
    )}
    <label for="viewer-select">{viewAs.picker.viewerLabel}</label>
    <select id="viewer-select" name="viewer" key={circleKey} defaultValue={...}>
      <option value="">{viewAs.picker.stranger}</option>
      {visible.map(o => <option value={o.profileId}>{o.displayName} (@{o.handle}) · {kind label}</option>)}
    </select>
    {circleKey && visible.length === 0 && <p role="status">{viewAs.picker.circleEmpty}</p>}  // Req 5.8
    <button type="submit">{viewAs.picker.submit}</button>
  </fieldset>
</form>
```

- One flat list of Eligible_Viewers, each listed once, never grouped by circle (Req 5.1, 5.9). Choosing a circle narrows the list to `memberIds`. "A stranger" is always the first option.
- `defaultValue` is `selectedId` when that viewer is in the visible list, otherwise `""`. `key={circleKey}` remounts the select when the filter changes, so the default is recomputed without extra state.
- Native `<select>` and `<button type="submit">`: 44 px (`min-h-11`), `border-input`, brand blue focus ring, no horizontal scroll at 360 px (both selects are `w-full`, and a select clips long option text instead of widening). The chosen viewer is marked by the selected option, which assistive technology reads as the current value, and the banner states it in text (Req 7.4).
- Changing the viewer is a `GET` navigation to `/view-as?viewer=...`. It writes nothing (Req 7.6, 14.4). The URL carries `viewer` only (Req 17.4). The circle select has no `name`, so no circle value is ever submitted.
- Without JavaScript the circle select does nothing and the full list shows. The preview still works.
- The invalid viewer notice is rendered by the page above the form: `<p role="status">{viewAs.notice.notEligible}</p>`, when `resolveViewer` returned `invalid: true` (Req 6.4).
- Circle labels and member ids are props of this component, so they are in the Owner's own response only. No other component receives them. Page, banner, header and sections take no circle data, and their prop types have no field for it (Req 5.7, 16.3).

### 12. Silence: enforcement and verification (Req 4.13, 5.7, 11, 14, 16, 17, 18)

| Rule | Mechanism | Check |
|---|---|---|
| Never more than the simulated viewer could see | The page renders only `view_as` rows plus banner, picker and public header | Property 1 (markup test); `view-as.property.test.ts` once for the database side |
| No private circle name or circle id in the preview | Types carry none; `picker/` is the only module that touches circle data; keys are opaque | Property 3; source scan; picker markup test |
| No write | No write Server_Action, `admin`, or `relationship-button` import; the form is `GET`; the button is disabled | Property 4; source scan |
| No `record_profile_view`, notification, story view or search record | `view_as` and its callees are `stable`; the route never calls or inserts them | Source scan; privacy review of live definitions |
| Nothing remembered | No cookie, local storage or database write of the last viewer (Req 4.13) | Source scan: no `cookies().set`, `localStorage` or `.insert(` under `view-as/` |
| Not cached, not indexed | `isAppRoute` (no-store), `isNetworkOnly`, `robots.ts`, no sitemap entry, `robots: { index: false }` | Unit tests below |
| A private item and a missing item look the same | `SectionList` shows no count or hint (Req 15.3) | Property 1 markup test |
| Logs carry no private data | `logDbError(scope, error)` writes scope and code only (Req 17.6) | Source scan: no `console.*` call prints `.message` |
| No analytics, no email | None exist | Source scan: no `fetch(` and no `sendBeacon` under `view-as/` |

`silence.test.ts` reads every non test file under `src/features/view-as/` and `src/app/(app)/view-as/` and fails on any match. There is no warn only mode (Req 22.10):

- forbidden names by word boundary: `can_view`, `page_items`, `story_label`, `record_profile_view`, `content_items`, `item_circles`, `story_views`, `profile_views`, `search_appearances`, `notifications`, `admin`; and `from("vouches"`. The word boundary means `story_label_kind` and `story_label_text` (legitimate row fields) do not match `story_label`. Comments in these files avoid the forbidden names, because the scan reads comments too;
- forbidden imports: `relationships/actions`, `circles/actions`, `profiles/actions`, `business/actions`, `relationship-button`, `supabase/admin`;
- `@/features/circles` may be imported only by `picker/picker-data.ts`, and `private_name`, `member_label`, `show_member_label` and `is_all_followers` may appear only under `picker/`;
- the page source contains `index: false`.

**The privacy reviewer must verify** (Req 28.3): what the preview can reveal; that `acts_as` is checked by the database and the owner comes from the Acting_As_Helper; that the viewer id is validated before the call; that previewing creates no record; that no private name or circle id reaches anything but the picker; that the registry and Generic_Card render no storage path; and that `view_as` and its callees are still `stable`.

### 13. Error handling and the Error_Map (Req 3.6, 15, 20)

`src/lib/supabase/errors.ts` gets one row:

```ts
["PT403", "view_as.not_owner", { kind: "message", key: "viewAs.error.notOwner" }],
```

`viewAsErrorKey(error): StringKey` (pure, `error-key.ts`) runs `mapDbError(error)` and returns `result.key` for `message`, `field` and `generic`, and `"error.generic"` for `alreadyDone` and `redirectHome`. `view_as` raises `PT403 view_as.not_owner` only if the Owner is no longer managed by the login, which the Acting_As_Helper makes rare. It is handled anyway. A signed out call to `view_as` fails with a permission error, not `PT403` (Conflict 6), and maps to `error.generic`, but the route gate makes it unreachable.

### 14. Translations (Req 19)

New flat keys, identical in `en.ts` and `sw.ts`. The Swahili column is a draft for Dominic's review. The pull request lists each key with its English text (Req 19.4). The second native speaker check in `docs/LEGAL.md` stays open (Req 19.5).

| Key | English | Swahili (draft) |
|---|---|---|
| `viewAs.entry` | View as | Tazama kama |
| `viewAs.banner.label` | Preview | Uhakiki |
| `viewAs.banner.prefix` | Previewing as | Unahakiki kama |
| `viewAs.banner.stranger` | a stranger | mgeni |
| `viewAs.banner.note` | This is a preview. Its buttons are turned off. | Huu ni uhakiki tu. Vitufe vyake vimezimwa. |
| `viewAs.banner.change` | Change viewer | Badilisha mtazamaji |
| `viewAs.banner.leave` | Leave preview | Ondoka kwenye uhakiki |
| `viewAs.picker.legend` | Preview your page as | Hakiki ukurasa wako kama |
| `viewAs.picker.viewerLabel` | Viewer | Mtazamaji |
| `viewAs.picker.stranger` | A stranger | Mgeni |
| `viewAs.picker.strangerNote` | Anyone who is not connected to you sees what a signed out visitor sees. | Mtu yeyote ambaye hajaunganishwa nawe huona kile anachokiona mgeni ambaye hajaingia. |
| `viewAs.picker.noViewers` | You have no one to preview as yet. Your connections and followers will appear here. | Bado huna mtu wa kuhakiki kama yeye. Miunganisho na wafuasi wako wataonekana hapa. |
| `viewAs.picker.circleLabel` | Narrow the list to a circle | Punguza orodha kwa mduara |
| `viewAs.picker.circleAll` | Everyone | Wote |
| `viewAs.picker.circleEmpty` | No one here yet. | Hakuna mtu hapa bado. |
| `viewAs.picker.submit` | Show preview | Onyesha uhakiki |
| `viewAs.kind.connection` | Connection | Muunganisho |
| `viewAs.kind.follower` | Follower | Mfuasi |
| `viewAs.notice.notEligible` | That person is not one of your connections or followers, so the preview shows a stranger. | Mtu huyo si mmoja wa miunganisho au wafuasi wako, kwa hiyo uhakiki unaonyesha mgeni. |
| `viewAs.section.content` | On the page | Ukurasani |
| `viewAs.section.top8` | Top 8 | Top 8 |
| `viewAs.section.received` | Vouches received | Uthibitisho uliopokelewa |
| `viewAs.section.other` | More | Mengineyo |
| `viewAs.empty` | This viewer sees nothing here yet. | Mtazamaji huyu haoni chochote hapa bado. |
| `viewAs.loading` | Loading preview… | Inapakia uhakiki… |
| `viewAs.button.note` | Turned off in a preview. | Imezimwa kwenye uhakiki. |
| `viewAs.type.writing` | Writing | Maandishi |
| `viewAs.type.gallery` | Gallery | Picha |
| `viewAs.type.status` | Status | Hali |
| `viewAs.type.story` | Story | Hadithi |
| `viewAs.type.top8` | Top 8 vouch | Uthibitisho wa Top 8 |
| `viewAs.type.received` | Vouch received | Uthibitisho uliopokelewa |
| `viewAs.type.other` | Item | Kipengee |
| `viewAs.card.about` | About | Kuhusu |
| `viewAs.card.from` | From | Kutoka kwa |
| `viewAs.card.unknownName` | Someone | Mtu |
| `viewAs.story.onlyForYou` | Only for you | Kwa ajili yako tu |
| `viewAs.story.sharedWithYou` | Shared with you | Imeshirikiwa nawe |
| `viewAs.error.notOwner` | You can only preview a page you manage. | Unaweza kuhakiki ukurasa unaousimamia tu. |

Existing keys are reused: `circles.allFollowers`, `relationship.button.connect`, `relationship.button.follow`, `error.generic`. The preview always uses the Owner's Interface_Language and does not switch language for the viewer (Req 19.6).

### 15. Decision records (Req 27.4)

Each goes in its own file in `docs/decisions/`.

- **`011-view-as-route-and-section-registry.md`**: route shape and why `view-as` needs no reserved handle; the one call to `view_as`; the `RENDERERS` map, `RendererProps`, `lookupRenderer` and the Generic_Card; the three steps a later spec follows to add a renderer; the `ProfileHeader` extraction; the known limit for image renderers.
- **`012-view-as-viewer-validation-and-circle-filter.md`**: why the app validates the stand-in viewer (the database accepts any uuid); `resolveViewer` and "pass the option's id, not the raw string"; the stranger fallback with one notice; why the Circle_Filter is client only with opaque keys and no circle id in any URL or request; the GET form.
- **`013-preview-is-read-only-by-construction.md`**: no write imports, a disabled relationship button, `stable` functions, no remembered viewer, and the source scan that enforces it.

## Data Models

No tables, columns, policies or functions change.

### Existing database objects this spec uses

| Object | Used for |
|---|---|
| `public.view_as(p_owner_profile_id uuid, p_simulated_viewer uuid)` | The only source of page rows. `stable`, `security definer`, executable by `authenticated` only. Raises `PT403 view_as.not_owner` unless `acts_as(owner)`. Returns `section, item_id, content_type, author_profile_id, subject_profile_id, audience, details, body, top8_position, created_at, expires_at, story_label_kind, story_label_text`. |
| `public.my_relationships(p_acting uuid)` | Eligible viewers. Returns `relationship_id, type, direction, status, other_profile_id, other_handle, other_display_name, other_type, created_at`. |
| `public.relationship_counts(p_profile_id uuid)` | Header counts. |
| `profiles` (14 granted columns) and `business_details.category` | Header, and vouch author and subject names. |
| `circles` (`id, private_name, is_all_followers, ...`) and `circle_members` (`circle_id, member_profile_id`) | Circle_Filter data. Owner only, through the existing select policies. |
| `my_profiles()`, `acts_as()` | Acting context and the ownership check inside `view_as`. |

`view_as` returns, for a viewer who is not the Owner, a null `audience`, and for `received` rows always a null `audience`. The Preview_Screen reads `audience` nowhere.

### TypeScript types

The types of section 3, plus `RendererProps`, `SectionRenderer`, `RegistryKey` and `Registry` (section 7), `CircleFilterEntry` (section 11) and `ViewAsResult` (section 5).

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This spec has no property-based tests (Req 24.1). The four properties below are real invariants of the preview, stated in plain words. Each is checked by example-based unit tests over hand-picked tables of inputs that include the edge cases, not by fast-check. The database side of "never more than the viewer could see" is already proven by Spec 00 Property 6 in `tests/property/view-as.property.test.ts`, which runs once before the pull request (Req 24.2).

### Property 1: The preview renders exactly the rows `view_as` returns

*For any* list of `view_as` rows, including an empty list, rows in an unknown section, rows with null fields and rows with a story label, `groupRows` places every row in exactly one group and keeps the returned order inside each group. `SectionList` renders exactly one list item per row, adds none, and shows no count, hint or placeholder for anything not in the list. Two renders that differ only in rows the database did not return are identical, so a private item and a missing item look the same.

**Validates: Requirements 8.4, 9.1, 9.4, 9.5, 15.3, 16.1, 16.2**

### Property 2: An invalid simulated viewer never reaches `view_as`

*For any* raw `viewer` value that is absent, empty, not a string, not a uuid, a uuid of no eligible profile, a uuid of a pending or declined connection, an outgoing follow, the Acting_Profile's own id or the id of another managed profile, `resolveViewer` returns the Stranger_Viewer and `simulatedViewerId` returns `null`. *For any* raw value that is an eligible profile's uuid in any letter case, the id passed to `view_as` equals that option's `profileId` from the database rows, not the raw string. The only values `getViewAsRows` can receive are `null` or the `profileId` of an Eligible_Viewer.

**Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.11**

### Property 3: No private circle name or circle id appears in anything rendered for a simulated viewer

*For any* circle private name, member label and circle uuid supplied to the picker data, the markup of the banner, the header, the disabled button and every section contains none of them. The picker markup contains the private names as option text for the Owner and no circle uuid. The picker form has exactly one named control, `viewer`, so the URL can carry nothing else. The row type and the renderer props have no field that could hold a circle id or private name. A story label is shown only from `story_label_kind` and `story_label_text`.

**Validates: Requirements 5.7, 11.1, 11.2, 11.4, 11.7, 13.8, 16.3, 17.4**

### Property 4: The preview contains no control that writes data

*For any* simulated viewer and any preview state, the rendered preview has one form, with `method="get"`, and no enabled button other than that form's submit button and the two banner links. The relationship button is disabled with the same label and note for every viewer. No file under `src/features/view-as/` or `src/app/(app)/view-as/` imports a write Server_Action, `admin`, or `relationship-button`, and none calls `record_profile_view` or inserts into `notifications`, `profile_views`, `story_views` or `search_appearances`.

**Validates: Requirements 14.1, 14.2, 14.3, 14.4, 14.5, 14.7, 17.1, 17.2**

## Error Handling

- **Expected failures** return a typed result. `getViewAsRows` returns `{ ok: false, messageKey }`. Nothing throws for a bad viewer, a missing row or a forged parameter.
- **Unexpected failures** are logged with `logDbError(scope, error)`: scope and error code only. The preview logs no viewer id, display name, circle data or `error.message` (Req 17.6).
- **Raw database text** is never shown. Users see only String_Catalogue messages (Req 20.3).
- **`PT403 view_as.not_owner`** shows `viewAs.error.notOwner` in place of the sections, with the banner and picker still visible.
- **Any other `view_as` error** shows `error.generic` in `<p role="alert">`, with the banner and picker still visible (Req 15.6).
- **A failed relationship read** shows `error.generic` and the "Leave preview" link only. No second call is made, so only one message can show (Req 15.8).
- **A failed circle read** drops the Circle_Filter and keeps the rest.
- **A failed name read** shows `viewAs.card.unknownName` and the row still renders.
- **An invalid `viewer` parameter** shows the notice of Req 6.4 and the preview as a stranger. It is not an error state.
- **No eligible viewer** shows "A stranger" and `viewAs.picker.noViewers`.
- **Stale screens.** Each render calls the database again and caches nothing, so a changed relationship or circle shows on the next render (Req 16.4, 16.5).

## Testing Strategy

Property-based testing does not apply to this spec: the user asked for none (Req 24.1), the logic is small, and the database proof already exists. The four correctness properties above are checked by example tests. Pages and layout use markup tests and Playwright.

**Unit tests (Vitest, project `unit`, `npm test`).** Files sit next to the code. `renderToStaticMarkup(createElement(...))` from `react-dom/server` renders components inside `.test.ts` files, because the unit project includes only `src/**/*.test.ts`. The first test that imports a `.tsx` file confirms the unit project compiles JSX with the automatic runtime (`tsconfig` has `jsx: react-jsx`). If it does not, the project needs one config line, and that goes in the same commit.

| File | Cases (Req 22) |
|---|---|
| `options.test.ts` | Person with accepted, pending and declined connections and an outgoing follow; business with accepted connections, incoming followers and a pending request; incoming follow on a person page dropped; duplicates; order by name then id; no connections; no followers |
| `resolve-viewer.test.ts` | Accepted connection; business follower; unknown uuid; pending and declined uuid; malformed value; empty string (stranger, no notice); absent; array; own id; another managed profile id; upper case uuid; `simulatedViewerId` |
| `group-rows.test.ts` | All three sections; empty list; unknown section into `other`; order kept inside each group; count in equals count out |
| `registry.test.ts` | A registered key returns the entry; an unknown content type and an unknown section return the Generic_Card; `RENDERERS` is empty |
| `preview-state.test.ts` | One state each for `stranger`, `connection`, `follower`, `empty`, `error` |
| `banner.test.ts` | English and Swahili text for stranger, connection and follower; contains the display name; contains no circle name |
| `story-label.test.ts` | `member_label`, `only_for_you`, `shared_with_you`, null kind, blank member label; both languages |
| `excerpt.test.ts` | Each content type; vouch body; missing and blank values; truncation at 140 code points with an emoji at the cut; `image_path`, `cover_image_path` and `background` never appear in the output; date format in both languages |
| `error-key.test.ts` and `errors.test.ts` | `PT403 view_as.not_owner` gives `viewAs.error.notOwner`; an unknown error gives `error.generic`; `alreadyDone` and `redirectHome` give `error.generic` |
| `circle-filter.test.ts` | Opaque keys; labels; members limited to Eligible_Viewers; all followers circle gets the follower ids and the translated label; empty circle kept |
| `generic-card.test.ts` | Type, date and excerpt shown; vouch name lines and the placeholder; story label; no storage path or raw JSON in the markup for a row whose `details` holds `image_path` |
| `section-list.test.ts` | Property 1: one `<li>` per row, three headings with empty lines, `other` only when non empty |
| `viewer-picker.test.ts` | Property 3 and 4: one named control `viewer`, selected option, no circle uuid, filter hidden when there are no circles, `noViewers` line |
| `disabled-relationship-button.test.ts` | `disabled`, same label and note, no `<a`, no `onclick` |
| `silence.test.ts` | The source scan of section 12 |
| `proxy.test.ts` (edit) | `isAppRoute` accepts `/view-as` and `/view-as/x`, rejects `/view-asx`; a signed out request for `/view-as?viewer=<uuid>` redirects to `/sign-in?next=` with the exact path and query |
| `network-only.test.ts` (edit) | `/view-as` and `/view-as/x` are network only |
| `robots.test.ts` (new) | `disallow` holds `/view-as`; the sitemap lists no `/view-as` |
| `i18n/index.test.ts` (existing) | Key sets identical, every new key non empty |

**Playwright (360 px and 1440 px)**, `tests/e2e/view-as.spec.ts`: a signed out visitor requesting `/view-as`, `/view-as?viewer=<uuid>` and `/view-as/x` ends at `/sign-in` with `next` equal to the exact requested path and query (Req 23.1). The existing `/amina` and `/kahawacorner` tests keep proving the profile page after the header extraction.

**Skipped, and why.** A signed in end to end flow (open `/amina`, press View as, choose a stranger and then a connection, check the banner and the `Cache-Control` header) is **skipped**. The seeded logins use `@demo.pavio.world` emails that cannot receive a magic link, and the secret key may not be used outside `supabase/seed/`, so no login can be made without exposing a secret (Req 23.4, 26.5). The reason goes into `DEVLOG.md` and the pull request. The `Cache-Control` header for the signed in route is proven by the `isAppRoute` unit test, because a signed out redirect does not carry that header (Conflict 4, Req 23.2). No pgTAP file is added or run (Req 24.6).

**Property_Suite.** Run only `tests/property/view-as.property.test.ts`, once, before the pull request (Req 24.2). A timeout is re run alone (Req 24.4). A failure is fixed at its cause, never weakened (Req 24.5). No other property file runs, because no policy or function changes.

**Final checks (Req 25).** `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e` and both advisors, which must show the Advisor_Baseline of 6 `anon` and 28 `authenticated` function warnings plus leaked password protection. Then privacy-reviewer, security-reviewer and design-reviewer, once, with the re-run rule of Req 28.8.

## Notes for Dominic

1. **Decision needed: how to review the signed in screens.** The Preview_Screen needs a logged in Amina to look at by eye, and the design reviewer can only see signed in screens that way. The demo emails cannot receive a magic link and no login can be made without the secret key outside `supabase/seed/` (Req 26.5). Options: (a) you sign in as yourself, create a small test page with a connection, and the reviewer works from code and signed out screens, as in Spec 02; (b) you temporarily change Amina's auth email in the Supabase dashboard to an inbox you control, sign in, and change it back. Option (b) edits hosted auth data, so it needs your yes. The numbered steps are written at task time, and I stop at that step.
2. **Decision needed: the disabled button label.** It reads "Connect" on a person page and "Follow" on a business page, the same for every viewer (Req 14.6). A follower of a business would never press "Follow", but a single uniform label avoids claiming a relationship state. Confirm or give me the wording you want.
3. **Touches a Spec 02 file.** `public-profile.tsx` is split so the preview can reuse the header. The View as link needs a change in that file anyway. Behaviour of `/[handle]` does not change.
4. **Picker is a GET form with a native `<select>`, not a list of links.** It handles a business with hundreds of followers in one 44 px control and works without JavaScript. The cost is two taps (choose, then "Show preview"). A link list would be one tap but long. Say so if you prefer links.
5. **The circle filter is client only.** The server sends labels, opaque keys and member ids, never a circle uuid, so Req 6.8 is met by sending nothing. Without JavaScript the filter does nothing and the full list shows.
6. **Empty `viewer` is "A stranger" with no notice.** The form sends `?viewer=` for that choice. Req 6.4 says a present but invalid value shows a notice; an empty value is treated as absent. The requirements do not say this directly.
7. **Switching the acting profile with a `viewer` in the URL** usually shows the invalid viewer notice once, then the stranger preview, because that viewer is not eligible for the other profile (Req 3.5, 6.4).
8. **Swahili strings need your review**, in particular "Top 8", "Uthibitisho" for vouches, "Hadithi" for stories and "Ukurasani". The list is in section 14.
9. **Generated types are loose for `view_as`.** `p_simulated_viewer` is typed `string` and the returned fields are typed non-null. The design uses one commented cast on the argument and its own nullable row type. Regenerating the types will not change this.
10. **Image renderers need a small extension later.** The renderer contract carries no signed image URL. The gallery or story spec adds an optional prop for it. Existing renderers are unaffected.
11. **`getMyRelationships` throws raw errors.** The page catches them. I do not change that function.
12. **Dates use the Nairobi time zone** for every viewer, because no time zone is stored per profile.
