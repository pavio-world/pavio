# Requirements Document

## Introduction

Spec 06 gives Pavio three kinds of page content that already exist in the Database and have no screens: Writing (blog posts, always public), Gallery (photos with a chosen audience) and the Update (the status line, with an optional photo, place and expiry). It also gives the profile page its four tabs (About, Gallery, Vouches, Blog) and registers the next three renderers (`writing`, `gallery`, `status`) in the Section_Registry.

The Database side is mostly finished (Spec 00): `content_items`, `private.content_details_valid`, the one status per owner rule, `create_content_item`, `set_item_audience`, `item_audience`, `page_items`, `can_view` and the two storage buckets with their policies. One gap exists: a status holds only `text` and an optional `emoji`, cannot carry a photo or a place, and cannot expire. This spec closes the gap with one migration (Requirement 7) and reserves the new top level routes with a second (Requirement 14). It adds no visibility logic in TypeScript.

This spec builds no stories, notifications screen, AI features, groups, chat, Last.fm, search over posts, drafts, slugs or tags (unless Dominic decides otherwise in the open questions), and no visual polish of the profile page. The layout work in the mockup is a later pass and is function first here.

Done means: as Amina I write a post with a cover image and publish it. I upload three photos, one public, one connections only and one for my circle "the cabal". I set the Update "Attending the Africa Rising Summit" with a photo and a place that expires in 1 day, and it disappears for everyone but me when the time passes. I replace it and later clear it. Brian opens my page and sees my Update, my post and exactly the photos he is allowed to see. A stranger sees the post, the public photo and the Update only if it is public. A Signed_Out_Visitor sees the same as a stranger. The View as preview shows the same sections for the same viewer. Nobody can tell which circles a photo was shared to. The type check, tests, and the privacy, security and design reviews pass.

Sources of truth, in order: `.kiro/steering/product.md` and `privacy.md`, the other steering files, `AGENTS.md`, `docs/`, the Spec 00 Requirement 11 (content items), decisions NQ-5 and D-1 and Requirement 23 (storage), the migrations in `supabase/migrations/`, and the Spec 01 to 05 requirements and design. The authoritative brief is `docs/kiro-prompts/06-writing-gallery-status.md`. The branch `spec/06-writing-gallery-status` exists and is checked out. Spec 05 must be merged into `main` before the first task (Requirement 20).

The requirements are grouped by the seven numbered areas of the brief, followed by tests, documents and reviews, and the open questions for Dominic. A criterion that depends on an open question names it, for example "(open question 7)", and uses the recommended answer until Dominic decides.

## Facts verified in the repository

1. **`content_items` constraints.** `content_items_writing_public` forces audience `public` for `writing`. `content_items_story_expiry` is `(content_type = 'story') = (expires_at is not null)`, so a status cannot have `expires_at` today. `content_items_one_status_uq` allows one `status` row per owner. `content_items_image_path_owner` and `content_items_cover_image_path_owner` require the first folder of `image_path` and `cover_image_path` to be the owner's profile id.
2. **The before write trigger** (`private.content_items_before_write`) sets `expires_at` only for stories (`created_at + 24 hours`). On insert of a `status` it deletes the owner's other status rows in the same statement, so a replace is one insert. For an API caller on update it restores `created_at` and `expires_at` from the old row, so the API cannot back-date an item or extend an expiry.
3. **`private.content_details_valid`** today: `writing` needs `title` (1 to 200), `body` (1 to 50,000), optional `cover_image_path` whose second part is `writing`, and refuses `image_path`. `gallery` needs `image_path` of three parts with second part `gallery`, and an optional `caption` of at most 500. `status` needs `text` (1 to 100), optional `emoji` of at most 8 characters, and refuses `image_path`. `story` allows `image_path` with second part `story`.
4. **`private.media_kind_allowed`**: `public-media` allows kinds `avatar`, `cover`, `writing`; `private-media` allows `gallery` and `story`. The kind `status` is not allowed in either bucket. Buckets: `public-media` (public, 5 MB) and `private-media` (private, 10 MB), both limited to `image/jpeg`, `image/png` and `image/webp`.
5. **Storage read policies.** `storage_private_media_authenticated_select` lets the caller read an object if it acts as the owner folder, or if a `content_items` row the caller can see (RLS, filtered by `can_view`) has `details ->> 'image_path'` equal to the object name. The `anon` policy is the same without the owner branch. A status photo therefore becomes readable by exactly the viewers `can_view` allows once the kind is allowed, and unreadable to non owners as soon as the item expires. Note that the `image_path` match covers `image_path` only, not `cover_image_path`; writing covers are in the public bucket and need no policy.
6. **`page_items(p_owner, p_viewer)`** returns rows with `section` `content`, `top8` or `received`, with `details`, `audience` (the owner only, per Spec 05 decisions), `created_at` and `expires_at`. It is the only list the profile page and the View as preview use, through `getPageRows` (decision 019).
7. **Section_Registry and SectionList.** `RENDERERS` holds `top8` and `received`. `SectionList` is shared by the profile page and the preview (decision 019), takes `sections`, `showEmpty`, `headings` and prompt props, and caps endorsements at 6 with a native `<details>`. Stories and `content` rows use the Generic_Card.
8. **Proxy and service worker.** `proxy.ts` sends `Cache-Control: private, no-store` for `(app)` routes and single segment profile paths. `network-only.ts` lists `(app)` prefixes by hand and already blocks `/object/sign/` and `?token=` URLs.
9. **Reserved handles.** `reserved-handles.test.ts` fails when a top level route has no reserved word. `vouches` was the last word added (34 words after Spec 05).
10. **No notification types exist for content** (Spec 00 notifications). Content writes create no notification.
11. **Existing docs on user content.** `docs/LEGAL.md` already records the abuse and reporting gap for photos and a vouch. `docs/future-features.md` holds Drafts, Slugs and Tags for blogging (one migration with one pgTAP file each, or together).
12. **The mockup** (`docs/kiro-prompts/assets/06-profile-tabs.png`) shows a header card (cover banner, photo, name with a verified tick, role line, place, an Online dot, a connections count, Connect, Message, Contact and More buttons, mutual connections and "Vouched for by" avatars), then the Update card (photo, text, place, "Expires in 23h"), then a Listen In activity card, then the tab bar About, Gallery, Vouches, Blog, then the Gallery section (count, See all, a 3 column grid), then a bottom bar of five items.

## Glossary

- **App**: the Next.js application under `src/`. **Database**: the hosted Supabase Postgres project `pavio`.
- **Signed_Out_Visitor**, **Signed_In_User**, **Onboarded_User**, **Acting_Profile**, **Acting_As_Helper**, **Server_Client**, **Public_Profile_Page**, **Page_Profile**, **Page_Row**, **Section_Registry**, **Section_Renderer**, **Generic_Card**: as in Specs 03 and 05. The Acting_As_Helper is `getActingContext()`.
- **Owner**: the Acting_Profile viewing or editing content it owns.
- **Viewer**: the profile (or signed out visitor) looking at a page. **Stranger**: a Viewer who is neither the Owner nor an accepted connection nor a circle member.
- **Content_Item**: a row of `public.content_items`.
- **Post**: a Content_Item of type `writing`. **Photo**: a Content_Item of type `gallery`. **Update**: a Content_Item of type `status`. In the interface the Update is called "Update" and the Post list "Blog"; the Database names stay `status` and `writing`.
- **Cover_Image**: the optional image of a Post, stored in `public-media` under `<profile id>/writing/<file>`.
- **Gallery_File**, **Update_File**: image files in `private-media` under `<profile id>/gallery/<file>` and `<profile id>/status/<file>`.
- **Upload_Pipeline**: the server side path from the browser to storage and the Database row: type check by bytes, EXIF removal, resize, store, insert row.
- **EXIF_Removal**: stripping all metadata (including location) from an image before it is stored.
- **Signed_URL**: a short lived URL for a private file, made on the server with the Viewer's own session (never the secret key).
- **Update_Expiry**: the moment an Update stops being visible to anyone but its Owner. **Expiry_Preset**: one of the Owner's choices for the Update_Expiry (open question 14). **Expiry_Cap**: 14 days.
- **Writing_Editor**, **Post_Page**, **Gallery_Screen**, **Update_Control**: the `(app)` editor route, the public post route, the `(app)` gallery route and the control that sets the Update.
- **Profile_Tabs**: the four tabs About, Gallery, Vouches, Blog on the Public_Profile_Page and the preview. **Tab_Key**: the `?tab=` value (`about`, `gallery`, `vouches`, `blog`).
- **Content_Schema**: the Zod schemas in one shared file under `src/features/content/` (or the feature folders the design chooses) imported by forms and actions.
- **Content_Actions**: the Server_Actions that write Content_Items. **Content_Queries**: the server reads of the Owner's own items.
- **Error_Map**: `mapDbError` in `src/lib/supabase/errors.ts`.
- **Silence_Test**: a Vitest source scan in the style of Specs 02 to 05.
- **Reserved_Handles_Migration**: the migration that reserves the new top level routes. **Expiry_Migration**: the migration of Requirement 10.

## Requirements

### Area 1: Writing

### Requirement 1: Write and publish a post

**User Story:** As an Owner, I want to write a post with a title, a body and an optional cover image, so that my page can hold my writing.

#### Acceptance Criteria

1. THE Writing_Editor SHALL be an `(app)` route that creates a Post as the Acting_Profile.
2. WHEN the Owner submits a title of 1 to 200 characters and a body of 1 to 50,000 characters, THE Content_Actions SHALL create a Post with audience `public`.
3. THE Content_Schema SHALL trim the title, keep newlines in the body, strip control characters other than newline from both, and reject an empty title or body after trimming.
4. IF the title or the body is outside its bounds, THEN THE Writing_Editor SHALL show a translated field error and create no Post.
5. THE Writing_Editor SHALL offer no audience choice and no label control for a Post.
6. WHEN the Owner chooses a Cover_Image, THE Upload_Pipeline SHALL store it in `public-media` under `<acting profile id>/writing/<file>` and THE Content_Actions SHALL save its path in `details.cover_image_path`.
7. IF the Post row cannot be created after the Cover_Image was stored, THEN THE Content_Actions SHALL delete the stored file.
8. WHEN a Post is created, THE Content_Actions SHALL create no notification.
9. THE Writing_Editor SHALL offer no drafts, slugs or tags, and every save SHALL publish the Post immediately (open question 1, decided).

### Requirement 2: Read a post

**User Story:** As a Viewer, I want to open a post by its link, so that I can read it signed in or out.

#### Acceptance Criteria

1. THE Post_Page SHALL be a public route outside the signed out redirect, at the route the design chooses (open question 2), that is not a possible handle.
2. WHEN any Viewer opens an existing Post, THE Post_Page SHALL show the title, the author's name linking to their page, the date, the Cover_Image if any, and the body as plain text with newlines kept.
3. IF the Post does not exist, or its author profile does not exist, or the id is not a valid identifier, THEN THE Post_Page SHALL show the shared 404 page, identical in each of these cases.
4. THE Post_Page SHALL read the Post through the Server_Client so that the Database decides what the Viewer may read.
5. THE Post_Page SHALL be `noindex`.
6. THE Post_Page SHALL send a cache header that does not let a shared cache store a signed in response.

### Requirement 3: Manage my posts

**User Story:** As an Owner, I want to edit and delete my posts and see them listed, so that I can keep my writing tidy.

#### Acceptance Criteria

1. WHEN the Owner submits an edit, THE Content_Actions SHALL update the title, body and cover of that Post only if the Acting_Profile owns it.
2. WHEN the Owner confirms a delete in a ConfirmDialog, THE Content_Actions SHALL delete the Post row and then its Cover_Image file.
3. IF an item id does not exist or is not owned by the Acting_Profile, THEN THE Content_Actions SHALL return the same generic not found message for both cases.
4. THE Blog tab SHALL list the Posts the Page_Row set returns, newest first, each with the title, an excerpt (open question 2), the date and the cover thumbnail if any.
5. IF a Post has no Cover_Image, THEN THE Blog tab SHALL show the row without an image frame.
6. THE ConfirmDialog SHALL be a client side gate only, and WHEN the authorised delete action is invoked for an item owned by the Acting_Profile, THE Content_Actions SHALL delete it without checking on the server that a confirmation took place, while still checking `acts_as` and ownership.

### Area 2: Gallery

### Requirement 4: Upload photos safely

**User Story:** As an Owner, I want to upload photos that are safe to store and light to load, so that my gallery works on mobile data and leaks no location.

#### Acceptance Criteria

1. THE Upload_Pipeline SHALL accept only JPEG, PNG and WebP, decided from the bytes of the file on the server and not from the file name or the browser's claim.
2. IF a file is larger than the limit (open question 7) or is not one of the three types, THEN THE Upload_Pipeline SHALL refuse it with a translated message and store nothing.
3. THE Upload_Pipeline SHALL apply EXIF_Removal to every image before it is stored, including Cover_Images, Gallery_Files and Update_Files.
4. THE Upload_Pipeline SHALL resize an image whose long edge is above the resize target (open question 7) to that target, keeping the aspect ratio.
5. THE Upload_Pipeline SHALL store a Gallery_File in `private-media` under `<acting profile id>/gallery/<generated file name>`, where the file name is generated by the App and never taken from the upload.
6. WHEN the file is stored and the Photo row insert fails, THE Upload_Pipeline SHALL delete the stored file.
7. WHEN the row is created, THE Content_Actions SHALL save `details.image_path` and the optional `details.caption`.
8. THE Upload_Pipeline SHALL run on the server with the Acting_Profile's session, and THE App SHALL record the chosen image library and its bundle size effect in a decision file.
9. WHILE a Photo is uploading, THE Gallery_Screen SHALL show progress and prevent a second submit of the same form.

### Requirement 5: Manage photos

**User Story:** As an Owner, I want to set a caption and an audience on each photo and remove photos, so that I choose who sees what.

#### Acceptance Criteria

1. THE Gallery_Screen SHALL be an `(app)` route listing the Owner's own Photos newest first, each with its audience.
2. WHEN a Photo is uploaded, THE Gallery_Screen SHALL offer an audience of `public`, `connections` or `circles`, with `connections` as the default.
3. WHERE the audience `circles` is chosen, THE Gallery_Screen SHALL list only the Owner's own circles by their private names and SHALL require at least one.
4. THE Content_Schema SHALL validate the caption (trimmed, at most 500 characters, control characters stripped), the audience, circle ids as uuids and the item id as a uuid.
5. WHEN the Owner changes an audience, THE Content_Actions SHALL call `set_item_audience` with the item id, the audience and the circle ids in one request.
6. THE Gallery_Screen SHALL read a Photo's audience and circle ids only through `item_audience`.
7. WHEN the Owner confirms a delete, THE Content_Actions SHALL delete the Photo row and then its Gallery_File (open question 9).
8. THE Gallery_Screen SHALL NOT show anyone which circles a Photo was shared to other than the Owner.
9. WHEN the Photo row is deleted, THE Gallery_Screen SHALL stop showing the Photo immediately, the row deletion being the source of truth, even if the Gallery_File deletion fails or is deferred.
10. IF the Gallery_File deletion fails, THEN THE Content_Actions SHALL log only the error name, leave the file for a later cleanup, restore no row and block the Owner on no retry.

### Requirement 6: Show photos without leaking them

**User Story:** As a Viewer, I want to see exactly the photos I am allowed to see, so that nothing private reaches me.

#### Acceptance Criteria

1. THE App SHALL make a Signed_URL for a Gallery_File only on the server, with the Server_Client of the current Viewer, never with the secret key.
2. IF the Viewer cannot see the Photo row, THEN THE App SHALL make no Signed_URL for its file.
3. THE App SHALL give each Signed_URL a lifetime of no more than 5 minutes, the exact value being set in the design.
4. THE App SHALL keep every Signed_URL out of the service worker cache and out of any shared cache.
5. IF a Signed_URL cannot be made or the image fails to load, THEN THE Gallery section SHALL show a neutral placeholder and no error detail.
6. THE Gallery section SHALL load images lazily with sizes suited to a 360 px phone.
7. THE Gallery tab SHALL show exactly the Photo rows the Page_Items_Function returned for the Viewer, newest first.
8. IF the Viewer can see no Photo, THEN THE Gallery tab SHALL show a short neutral line for every Viewer, with no count, no frame and no placeholder tile.
9. WHILE the Owner views the own page and has no Photo, THE Gallery tab SHALL show the prompt "Add your first photo" linking to the Gallery_Screen.
10. WHEN the Viewer opens a Photo, THE Gallery tab SHALL show it larger in a native `dialog` with the caption, and WHILE the dialog is open and showing a Photo, THE dialog SHALL be closable by the keyboard and readable by a screen reader.
11. WHERE the Photo count exceeds the number that fits (open question 6), THE Gallery tab SHALL show a See all control (open question 17).

### Area 3: Update (the status line)

### Requirement 7: Database support for the Update (Expiry_Migration)

**User Story:** As the product owner, I want the Database to hold an Update's photo, place and expiry, so that the rules are enforced below the App.

#### Acceptance Criteria

1. THE Expiry_Migration SHALL change `content_items_story_expiry` so that a `story` always has `expires_at` and a `status` may have one, and no other type has one.
2. THE Expiry_Migration SHALL keep stories at exactly 24 hours.
3. THE Expiry_Migration SHALL let the guard trigger set a status `expires_at` from a chosen duration passed in `details` (a validated preset field) or a function parameter, as the design decides, and SHALL set no expiry when no duration is given.
4. THE Database SHALL refuse an Update duration above 14 days, even when the caller bypasses the App.
5. THE Expiry_Migration SHALL leave `expires_at` unwritable and unextendable by an API caller, on insert and on update.
6. THE Expiry_Migration SHALL extend `private.content_details_valid` for `status` with an optional `image_path` whose second part is `status` and whose third part is not empty, an optional `place` of 1 to 80 characters, and the duration field.
7. THE Expiry_Migration SHALL keep `image_path` refused on `writing`.
8. THE Expiry_Migration SHALL add the kind `status` to `private.media_kind_allowed` for `private-media`.
9. THE Expiry_Migration SHALL record in its comment and in a decision file that it reverses Spec 00 Requirement 11.14 for `status`.
10. THE Expiry_Migration SHALL come with a pgTAP file covering: a status that expires, a status over 14 days refused, a story still 24 hours, a status photo path in the wrong folder or kind refused, a status without a duration having no expiry, the API unable to write or extend `expires_at`, an expired Update visible to nobody but its Owner, and `view_as` never showing an expired Update.
11. WHEN the Expiry_Migration plan is ready, THE developer SHALL tell Dominic the plan before applying it.
12. THE pgTAP file SHALL confirm that the storage select policy lets a permitted Viewer read a status photo, refuses a Stranger, and refuses every non owner after expiry.
13. IF a duration is supplied both in the `details` preset field and as the function parameter, THEN THE guard trigger SHALL use the function parameter.

### Requirement 8: Set, replace and clear an Update

**User Story:** As an Owner, I want a short line about what I am doing now, so that people who may see it know.

#### Acceptance Criteria

1. THE Update_Control SHALL set the Update text of 1 to 100 characters, an optional single emoji, an optional place of up to 80 characters of free text (open question 12), an optional photo, an audience and an Expiry_Preset.
2. THE Content_Schema SHALL validate the text (trimmed, control characters stripped), the emoji as one grapheme, the place, the audience, circle ids and the preset.
3. WHEN the Owner saves an Update while another exists, THE Content_Actions SHALL replace it with one insert in one request, relying on the Database's one status rule.
4. WHEN the Owner clears the Update, THE Content_Actions SHALL delete the row and remove its Update_File if any.
5. THE Update_Control SHALL default the audience to `connections` and explain in one short line that an Update shown to fewer people is simply not shown to the others (open questions 5 and 13).
6. THE Update_Control SHALL work on a 360 px phone with touch targets of at least 44 px, at the place the design chooses (open question 4).
7. WHEN an Update is created or replaced, THE Content_Actions SHALL create no notification, whatever the audience of the Update, including chosen circles.
8. IF the Database returns an error, THEN THE Content_Actions SHALL map its code through the Error_Map to a generic translated message.

### Requirement 9: Update photo and expiry

**User Story:** As an Owner, I want to choose how long an Update lasts and attach one photo, so that it stays current and leaves nothing readable behind.

#### Acceptance Criteria

1. THE Update_Control SHALL offer the Expiry_Presets 24 hours, 3 days, 1 week, 2 weeks and no expiry (open question 14).
2. THE Update_Control SHALL count the expiry from the moment the Update is created or replaced, and SHALL never let the Owner edit `expires_at` directly.
3. WHILE an Update has an expiry, THE Update card SHALL show the time left to the Owner (for example "Expires in 23h").
4. WHEN an Update expires, THE Database SHALL hide it from everyone except its Owner through `can_view`.
5. WHEN the Owner views the own expired Update, THE Update card SHALL show its old text and photo, mark it "Expired" and offer a one step action to set a new Update, and THE Public_Profile_Page SHALL show that expired Update to nobody else (open question 15, decided).
6. THE Upload_Pipeline SHALL store an Update photo in `private-media` under `<acting profile id>/status/<generated file name>` with the same rules as Requirement 4.
7. WHEN an Update is replaced or cleared, THE Content_Actions SHALL delete the old Update_File in the same request.
8. WHEN an Update expires without being replaced, THE App SHALL remove the Update_File by the method the design chooses (open question 16), and until then the file SHALL be unreadable by Signed_URL to every non owner.
9. THE design SHALL list in its cut list that the photo is cut before the expiry and the place is cut before the photo, and the plain text Update SHALL work first.

### Requirement 10: The Update on the page

**User Story:** As a Viewer, I want to see someone's current Update at the top of their page, so that I know what they are doing.

#### Acceptance Criteria

1. THE Public_Profile_Page SHALL show the Update card in the header area above the Profile_Tabs, not as a tab.
2. THE Update card SHALL show the text, and the photo, the place and the time left only when they exist.
3. THE Update card SHALL be built from the `status` Page_Row the Page_Items_Function returns, with no separate query.
4. IF the Viewer cannot see an Update, THEN THE Public_Profile_Page SHALL show no Update card, no placeholder and no hint that one exists.
5. THE Update card SHALL be rendered by the one shared `ProfileHeader`/section component so that the View as preview shows the same Update for the same Viewer.
6. THE Update card SHALL show the time left only to the Owner (open question 15).

### Area 4: The profile page, its tabs and the preview

### Requirement 11: Profile tabs

**User Story:** As a Viewer, I want the page split into About, Gallery, Vouches and Blog, so that I can find what I want.

#### Acceptance Criteria

1. THE Public_Profile_Page SHALL show the four Profile_Tabs under the header in the order About, Gallery, Vouches, Blog.
2. THE Profile_Tabs SHALL be native links that set `?tab=<Tab_Key>` on the same page, rendered on the server with no client JavaScript required.
3. THE Profile_Tabs links SHALL use `prefetch={false}`.
4. WHEN the `tab` value is missing or unknown, THE Public_Profile_Page SHALL show About.
5. THE Profile_Tabs SHALL be a `nav` with an accessible label, with `aria-current="page"` on the active link, usable by keyboard and with a touch target of at least 44 px on a 360 px phone.
6. THE Public_Profile_Page SHALL make one `getPageRows` call per render and filter the rows by section and type for the active tab.
7. THE About tab SHALL show the bio and the "what I do" tags (open question 18).
8. THE Gallery tab SHALL show the Gallery section of Requirement 6.
9. THE Vouches tab SHALL show the Top 8 and Endorsements sections of Spec 05, with their renderers unchanged.
10. THE Blog tab SHALL show the Writing section of Requirement 3.
11. THE Profile_Tabs SHALL show every tab to every Viewer, and a tab with nothing the Viewer may see SHALL show a short neutral line, so that the tab bar never reveals hidden content, and a tab whose rows exist but are all hidden from the Viewer SHALL be treated exactly like a tab with zero rows and show the same neutral line.
12. WHILE the Owner views the own page, an empty tab SHALL show the add prompt instead of the neutral line.
13. THE View as preview SHALL use the same Profile_Tabs and the same `SectionList` as the real page.
14. THE profile tab layout SHALL be plain and function first, built from the design system tokens, without the glass effect, cover banner, avatar stacks or animations (a later pass, Requirement 20.6).
15. WHERE the Page_Profile is a Business_Profile, THE Public_Profile_Page SHALL show the same four tabs (open question 19).

### Requirement 12: Renderers and the shared section list

**User Story:** As a developer, I want the three new sections to follow the existing registry, so that the page and the preview cannot drift.

#### Acceptance Criteria

1. THE Section_Registry SHALL register Section_Renderers for the keys `writing`, `gallery` and `status`, as pure display components taking plain props.
2. THE profile page and the View as preview SHALL continue to import the one shared `SectionList`, extended with the new sections.
3. THE Silence_Test SHALL confirm that no other file exports a section list and that `RENDERERS` holds the three new keys.
4. THE `story` rows SHALL keep using the Generic_Card.
5. THE page SHALL render exactly the Page_Rows returned and SHALL add no row.

### Requirement 13: Caching and non existence

**User Story:** As an Owner, I want new routes to keep private data out of caches and out of probing, so that nothing leaks.

#### Acceptance Criteria

1. THE App SHALL send `Cache-Control: private, no-store` for the Writing_Editor, the Gallery_Screen and every new `(app)` route, and for the profile page as today.
2. THE App SHALL list each new `(app)` route in `network-only.ts`, the signed out redirect and the robots disallow list, and SHALL leave the Post_Page out of the signed out redirect.
3. IF a handle is missing or hidden, THEN THE Public_Profile_Page SHALL give the same response as before this spec.
4. IF a Photo, Post or Update is missing or forbidden, THEN THE App SHALL give the same externally visible status and body in both cases and reveal no existence, and differences in logs or timing SHALL be acceptable.
5. THE App SHALL say in the design what was changed in the proxy for the new routes.

### Area 5: Navigation and entry points

### Requirement 14: Shell links and reserved handles

**User Story:** As an Owner, I want links to my gallery and my writing in the shell, so that I can reach them from a phone.

#### Acceptance Criteria

1. THE signed in shell SHALL link to Gallery and to Write (or one Posts link) next to Connections, Circles and Vouches, with `prefetch={false}` and a touch target of at least 44 px.
2. THE signed in shell SHALL stay usable on a 360 px phone, using the layout the design proposes (open question 20), and SHALL NOT build the five item bottom bar.
3. THE Reserved_Handles_Migration SHALL reserve every new top level route as a handle.
4. THE pgTAP counts in `01_schema.test.sql` and `17_terms_acceptances.test.sql` SHALL be extended for the new words.
5. THE `src/lib/supabase/reserved-handles.test.ts` test SHALL pass.

### Area 6: English and Swahili

### Requirement 15: Translations

**User Story:** As a Swahili speaking user, I want the new screens in Swahili, so that Pavio works in my language.

#### Acceptance Criteria

1. THE App SHALL add every new interface string to `en.ts` and `sw.ts` with identical keys.
2. THE App SHALL list all new Swahili strings in the pull request and in `DEVLOG.md` for Dominic's review.
3. THE App SHALL show Post text, captions, place and Update text as written by the Owner, never translated.
4. THE second native speaker check in `docs/LEGAL.md` SHALL remain open before launch.

### Area 7: Security and privacy baseline

### Requirement 16: Validation and acting as

**User Story:** As the product owner, I want every write validated and attributed to the acting profile, so that content cannot be forged.

#### Acceptance Criteria

1. THE Content_Actions SHALL validate every input with the Content_Schema on the server before any Database or storage call.
2. THE Content_Actions SHALL take the Acting_Profile from the Acting_As_Helper and never from the client.
3. IF validation fails, THEN THE Content_Actions SHALL return a translated field error and make no call.
4. THE Content_Actions SHALL map every Database error code through the Error_Map and show generic messages.
5. THE Content_Actions SHALL be Server_Actions, and file uploads SHALL pass through the server with size and type checks before storage.

### Requirement 17: Reading and rendering

**User Story:** As a Viewer, I want user text shown safely and private fields never read, so that nothing leaks or runs.

#### Acceptance Criteria

1. THE App SHALL render Post, caption, place and Update text as text and SHALL NOT use `dangerouslySetInnerHTML` for it.
2. THE profile page SHALL read content only through `getPageRows` and SHALL NOT read `content_items` directly.
3. THE Owner's own screens MAY read the Owner's `content_items` through the granted columns, and SHALL NOT read `item_circles`, `circles.private_name` or the member label.
4. THE App SHALL read an item's audience and circle ids only through `item_audience`.
5. THE App SHALL call neither `can_view` nor the secret key from the new code.
6. THE App SHALL add no `NEXT_PUBLIC_` variable.

### Requirement 18: Silence, logging and legal

**User Story:** As a user, I want nothing the App does to reveal who can see my content, so that circles stay silent.

#### Acceptance Criteria

1. THE App SHALL NOT log Post, caption or Update text, file names or the ids of private items, and SHALL log only an error name.
2. WHEN a Post, Photo or Update is created, changed or deleted, THE Database SHALL create no notification, and a test SHALL prove it.
3. THE App SHALL NOT tell anyone which circles an item was shared to.
4. THE docs SHALL record that Posts, Photos and Updates are user content under the existing abuse and reporting gap, and SHALL report whether the 18 plus rule and the Terms need a line about uploads, and updating the Terms text SHALL be deferred.
5. THE Update photo, place and expiry migration and the Reserved_Handles_Migration SHALL be the only migrations unless a real gap is found, and any other migration SHALL be raised with Dominic first and come with a pgTAP test.

### Tests, documents, reviews and Dominic's tasks

### Requirement 19: Tests

**User Story:** As the product owner, I want proof the rules hold, so that I can trust the release.

#### Acceptance Criteria

1. THE unit tests SHALL cover the Content_Schema bounds (control characters, one emoji, circle ids), the Update replace and clear logic, the pure image helpers (type by bytes, size limit, resize target), the Error_Map rows for content codes, the view models for a Post row, a Photo card and an Update line, the registry lookups for the three keys, and that the page and the preview use the same section component.
2. THE Silence_Test SHALL scan the new feature folders and routes for: a direct `content_items` read for the page, a `can_view` call, an `item_circles` or circle name read, an admin client import, `dangerouslySetInnerHTML`, content text in a `console` call, and a `<Link>` without `prefetch={false}` where prefetching could reveal anything.
3. THE pgTAP files SHALL cover every migration added (Requirement 7.10) and SHALL roll back and leave no data.
4. THE storage checks against the hosted project SHALL use temporary data cleaned up afterwards, and SHALL show that an upload to the wrong bucket or kind is refused, an upload under another profile's folder is refused, a signed URL for a connections only Photo works for a connection and fails for a Stranger, and a deleted item's file is gone.
5. THE Playwright smoke tests SHALL show that the new `(app)` routes redirect to `/sign-in?next=...` signed out with `Cache-Control: private, no-store`, that the Post_Page opens signed out, that a missing Post gives the shared 404, that a signed out profile with public content shows only public sections, and that the service worker caches no new route or Signed_URL.
6. WHERE a seeded demo login that exposes no secrets exists, THE Playwright suite SHALL include a signed in flow, otherwise the skip and its reason SHALL be recorded.
7. THE property tests in `tests/property/` SHALL NOT be run in this spec, and the pull request SHALL say they were skipped on Dominic's instruction and that the expiry guard change is covered by pgTAP only.
8. THE developer SHALL run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the Playwright suite and the advisors, and any advisor result beyond the baseline (6 `anon` and 28 `authenticated` function warnings plus leaked password protection, unless a migration here changes it) SHALL be recorded as a finding in the pull request, and a human MAY accept it with a written justification before merging.

### Requirement 20: Documents, reviews and pull request

**User Story:** As Dominic, I want the docs, reviews and pull request complete, so that I can review and merge.

#### Acceptance Criteria

1. WHEN Spec 05 is not merged into `main`, THE developer SHALL stop and tell Dominic before the first task.
2. THE developer SHALL update `PROGRESS.md`, `DEVLOG.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/LEGAL.md`, `docs/future-features.md` and `docs/DATABASE.md` (only if a migration was added), and `AGENTS.md` only if a command changed.
3. THE developer SHALL record decisions from `docs/decisions/023-...md` onward for the upload pipeline, the post route, where the Update is set, the Update expiry and why it reverses Requirement 11.14, how Signed_URLs are made and kept out of caches, and the image library.
4. BEFORE the pull request, THE developer SHALL run the privacy-reviewer, the security-reviewer and the design-reviewer, and SHALL fix every Critical and High finding.
5. THE design-reviewer run SHALL cover the editor, the post page, the gallery screen with photos at each audience, the Update control, and a profile page for the Owner, a connection and a Stranger, with empty states, the View as preview, light and dark, at phone and desktop width.
6. THE developer SHALL add to `docs/future-features.md` an entry "Profile page layout polish" listing each mockup part and what it needs.
7. THE developer SHALL follow `git.md` (atomic Conventional Commits staged by path, branch pushed, pull request with the required headings) and then stop for Dominic to merge.

### Requirement 21: Demo content (needs Dominic)

**User Story:** As Dominic, I want demo content to review the sections by eye, so that I can check each audience.

#### Acceptance Criteria

1. WHEN the existing seed lacks Amina with a Post, an Update and Photos at each audience (public, connections, one circle), THE developer SHALL list exactly what is needed and ask Dominic before touching `supabase/seed/`.
2. THE developer SHALL NOT run any seed against the hosted project without Dominic's approval.
3. THE demo images SHALL be invented or licence free and never a real person's photo.
4. THE developer SHALL give Dominic exact numbered steps for each task only he can do, and SHALL NOT invent or print a credential.

## Open questions for Dominic

Each question has a recommended answer. The requirements above use the recommended answer until Dominic decides.

1. **Drafts, slugs and tags now or later?** DECIDED: none. No migration in this spec; every save publishes immediately. They stay in `docs/future-features.md`.
2. **Post page route, and excerpts or full posts on the page?** Recommended: `/p/<post id>` (a uuid, so a missing id is a plain 404), with `p` reserved as a handle. The Blog tab shows excerpts (first 160 characters) with a link, never full posts.
3. **Images inside a post body?** Recommended: no, cover image only. Plain text body keeps rendering safe and the bundle small.
4. **Where is the Update set?** Recommended: a small control on `/edit` for people and `/business/edit` for businesses, plus a link on `/home`. The card sits above the tabs on the page.
5. **Update and Photo audience: chosen each time or remembered?** Recommended: chosen each time, default `connections`. Nothing is remembered, so a setting cannot surprise the Owner.
6. **How many photos before See all?** Recommended: 6 thumbnails (two rows of three, as in the mockup) on the Gallery tab, then the See all control.
7. **Upload limits and resize target?** Recommended: keep the bucket limits (10 MB private, 5 MB public covers), resize to a long edge of 2048 px for Photos and Update photos and 1600 px for covers, re-encode to WebP at quality 82 on the server.
8. **Compress on the phone before upload?** Recommended: no, server only. A server limit of 10 MB still applies; client compression is a later optimisation.
9. **Delete a photo's file immediately?** Recommended: yes, in the same Server_Action, after the row is deleted; a failed file delete is logged by error name only and retried by a later cleanup.
10. **Do businesses get the same three sections?** Recommended: yes. A business uses the same Update, Gallery and Blog, with its own Acting_Profile. Business audiences use `public` and `connections` (followers); `circles` only if the business has circles.
11. **What may the Update text contain?** Recommended: plain text, no links turned into anchors, one emoji separate from the text.
12. **What does the place field accept?** Recommended: free text of 1 to 80 characters, no map and no coordinates.
13. **How is the Update audience explained?** Recommended: one line under the audience field: "People outside this audience will not see your Update."
14. **Expiry presets, and is "no expiry" allowed?** Recommended: 24 hours (default), 3 days, 1 week, 2 weeks, and no expiry, matching "stays until changed" in `product.md`. The cap of 14 days applies only when an expiry is chosen.
15. **Does the Owner see an expired Update?** DECIDED: the Owner sees it, with its old text and photo, marked "Expired" with a one step "Set a new Update" button. Other Viewers see nothing.
16. **How is an expired Update photo removed from storage?** Recommended: unreadable immediately through the existing policy; the file is deleted the next time the Owner opens `/edit` or sets an Update, and by a weekly scheduled cleanup if one is cheap to add (otherwise recorded as later).
17. **Does See all open a longer grid on the same tab or a separate screen?** Recommended: the same tab, with `?tab=gallery&all=1` showing the full grid, so no new route is needed.
18. **Does the Gallery tab replace the grid on About, or does About stay text only?** Recommended: About stays text only (bio and tags).
19. **How does the tab bar behave on a business profile?** Recommended: the same four tabs. Vouches shows the business's Top 8 or endorsements as today; empty tabs show the neutral line.
20. **How does the shell navigation fit the new links on a 360 px phone?** Recommended: keep Connections, Circles and Vouches; add a native `<details>` "More" menu holding Gallery, Write and Edit, with 44 px targets.
21. **Which mockup parts are out of scope because the Database has nothing for them?** Recommended: the verified tick, the Online dot, the Contact button, mutual connections and "Vouched for by" avatars, the Message button (spec 12, stretch), the Listening card (Last.fm, spec 13), the cover banner and the bottom bar of five items. They are recorded under "Profile page layout polish" in `docs/future-features.md`.
