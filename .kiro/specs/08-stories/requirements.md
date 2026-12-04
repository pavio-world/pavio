# Requirements Document

## Introduction

Spec 08 gives Pavio stories: short lived items (24 hours) with a chosen audience and, for circle stories, a label the viewer sees. A story is separate from the Update (the status line of Spec 06). The Database side is finished (Spec 00 Requirements 11, 12 and 13): the `story` content type, the fixed 24 hour expiry, `create_content_item`, `set_item_audience`, `can_view`, `story_label`, `story_views`, the `story` file kind in `private-media`, and `page_items`, which already returns `expires_at`, `story_label_kind` and `story_label_text`. What is missing is posting, viewing, the seen state and the screens. `flags.stories` is still `false` and story rows fall back to the generic card.

This spec builds no video or audio, no replies or reactions, no story notifications, no stickers or drawing, no highlights or archive, no group audience, no new home page beyond a story row, no bottom navigation, no AI themes, chat or Last.fm. It adds no database migration unless Dominic approves one. The home row needs none (open question 3, decided).

A leak of a circle only story is the worst possible bug. Every requirement below that decides who sees a story, a label or a file is a privacy requirement and has a test (Requirement 31).

Done means: Amina posts a photo story to her family circle, which has its member label on. Wanjiru sees a ring for Amina, opens the story and sees the label "Fam". Brian, a connection outside that circle, sees no ring, no story, no count and no file. A Signed_Out_Visitor sees nothing. Amina sees that Wanjiru viewed it. View as shows Amina exactly what Wanjiru and Brian would see and records no view. A business story to all followers shows "Shared with you". After 24 hours the story is gone for everyone. Everything reads in English and Swahili on a 360 px phone. The type check, tests, and the privacy, security and design reviews pass.

Deadline: 4 December 2026, 2:00 pm Pacific (1:00 am 5 December, Nairobi). The spec is kept small. Requirement 35 lists what is cut first and what is never cut.

Sources of truth, in order: `.kiro/steering/product.md` and `privacy.md`, the other steering files, `AGENTS.md`, `docs/`, Spec 00 Requirements 11, 12 and 13, the migrations `create_content_vouches_and_can_view`, `create_content_functions`, `create_story_views`, `create_story_label`, `create_page_items_and_view_as`, `create_storage_buckets` and `status_photo_place_expiry`, the pgTAP files `10_story_labels`, `11_view_as` and `15_storage`, and the Spec 02 to 07 requirements and design. The authoritative brief is `docs/kiro-prompts/08-stories.md`. The branch `spec/08-stories` exists and is checked out. Spec 07 must be merged into `main` before the pull request is opened (Requirement 34).

The requirements are grouped by the seven areas of the brief, followed by tests, documents, things only Dominic can do, reviews and the pull request, the cut order, and the open questions. A criterion that depends on an open question names it, for example "(open question 2)". All open questions are now resolved (see the last section). A criterion marked Optional is cut first (Requirement 35). Because every Story_Route redirects a Signed_Out_Visitor to sign in (Requirement 25), the public story case for a Signed_Out_Visitor applies only to the Story_Ring on `/[handle]`.

## Facts verified in the repository

1. **Story rows.** `content_details_valid` accepts a story whose `details` has `image_path` (three part path, middle part `story`), `text` (1 to 280 characters), or both, and an optional string `background`. It refuses a story with neither. `private.content_items_before_write` sets `expires_at` to `created_at + 24 hours` on insert and ignores an API change of `expires_at` or `created_at`. A trusted caller (seed, tests) may back date.
2. **Creation.** `create_content_item(p_owner, p_type, p_details, p_audience, p_circle_ids, ...)` checks `acts_as(p_owner)` (`PT403 acting.not_allowed`) and writes the item and its circle links in one request. `set_item_audience(p_item_id, p_audience, p_circle_ids)` replaces the audience and links in one request and answers a missing item and an item the caller does not own with the same `PT404 content.not_found`.
3. **Story views.** `story_views` has one row per `(story_id, viewer_profile_id)`. `authenticated` has `select` and `insert (story_id, viewer_profile_id)` only. The insert policy requires `acts_as(viewer_profile_id)` and `can_view(story_id, viewer_profile_id)`. A non story item raises `PT422 story_view.not_a_story`. The select policy allows a row when the login acts as the viewer or acts as the story owner. `anon` has nothing.
4. **Labels.** `story_label(p_story_id, p_viewer_profile_id)` returns kind `member_label` (with the label text), `only_for_you` or `shared_with_you`, or nothing for the owner, an invisible story or an audience other than `circles`. `page_items` returns the same two fields on each story row for the viewer given. `storyLabelText` in `src/features/view-as/story-label.ts` turns the kind and text into a translated string (null for a blank or missing label).
5. **`page_items` and the owner.** `page_items(p_owner, p_viewer)` lists the owner's content through `private.can_view`, and returns `audience` only when the viewer is the owner. The owner's own **expired** stories are returned to the owner, so the app must filter them out.
6. **The acting profile trap.** The select policy on `content_items` allows a row when any profile the login manages may see it. A plain table query therefore shows a person acting as themselves the stories meant for their business. `getPageRows(ownerId, viewerId)` in `src/features/profiles/page-rows.ts` is the one caller of `page_items` and takes the viewer explicitly.
7. **Files.** `private-media` allows the kind `story` (`private.media_kind_allowed`), and its select policy matches `image_path` of a referencing item the caller may see. `ImageKind` in `src/features/content/image.ts` is `gallery`, `status` or `writing`. `pathsToSign` in `src/features/profiles/media-paths.ts` covers gallery and status only. `removeUnreferenced` in `src/features/content/storage.ts` sweeps `gallery`, `status` and `writing` folders only. `signUrls` makes URLs that last 300 seconds, files upload with `cacheControl: "60"`, and decision 026 records an access removal window of about 6 minutes.
8. **Registry.** `RENDERERS` in `src/features/view-as/registry.ts` has no `story` entry, so stories use `GenericCard`. `RegistryKey` already includes `"story"`. `ProfileSections` renders the profile page and the preview from the same list (decision 027).
9. **Shell and routes.** `src/app/(app)/home/page.tsx` shows the search box, the acting profile and a link to create a business, with no story row. `src/lib/pwa/network-only.ts` lists `(app)` routes by prefix. `stories` is not in `reserved_handles`. `site.legal.privacyVersion` is `2026-12-03`.
10. **Silence tests.** `src/features/view-as/silence.test.ts` forbids `story_views`, `content_items`, `record_profile_view` and the circle tables in the View as code. `src/features/content/silence.test.ts` forbids `item_circles`, `private_name`, `story_views`, `notifications` and the admin client in `features/content`. Both must keep passing.
11. **Seed.** The seed has Amina's family story, Kahawa Corner's follower story and an expired story from Zawadi. A seed run refreshes their times.

## Glossary

- **App**: the Next.js application under `src/`. **Database**: the hosted Supabase Postgres project `pavio`.
- **Signed_Out_Visitor**, **Signed_In_User**, **Onboarded_User**, **Acting_Profile**, **Acting_As_Helper** (`getActingContext()`), **Server_Client**, **Public_Profile_Page**, **Server_Action**, **Silence_Test**, **Error_Map** (`mapDbError`), **Preview** (the View as route and its components), **Prefetch_Request**: as in Specs 02 to 07.
- **Story**: a `content_items` row of type `story`. **Owner**: the profile that owns the Story.
- **Managed_Owner_Profile**: any profile the login manages that owns the Story, including the Acting_Profile when it is the Owner.
- **Story_Details**: the `details` of a Story: optional `image_path`, optional `text` of 1 to 280 characters, optional `background`.
- **Background_Name**: one of a fixed list of names taken from `design-system.md`, each mapped to a CSS class, with a default for an unknown value.
- **Active_Story**: a Story whose `expires_at` is later than the current time. The pure function `isStoryActive(expiresAt, now)` decides this, and a Story with a null or unparsable `expires_at` is not active.
- **Story_Row_Data**: the `page_items` rows of type `story` returned for the Acting_Profile as viewer and filtered by `isStoryActive`.
- **Story_Ring**: the ring drawn around an avatar when the viewer may see at least one Active_Story of that profile. **Unseen_Ring** and **Seen_Ring** are its two states.
- **Home_Story_Row**: the row of avatars on `/home` (open question 1). **Add_Story_Entry**: the first slot, the Acting_Profile's own avatar with an "add story" control.
- **Story_Viewer**: the full screen overlay that shows one Owner's Active_Stories, oldest first (open question 2).
- **Story_Composer**: the screen where the Acting_Profile writes a Story (open question 4).
- **Story_Label**: the text from `story_label_kind` and `story_label_text` through `storyLabelText`.
- **Not_Available_State**: the one neutral screen shown for a Story that does not exist, has expired, was deleted, or is not visible to the viewer.
- **View_Recorder**: the code path that inserts a row into `story_views`.
- **Recorded_Story_View**: the showing of a Story in the Story_Viewer to an Onboarded_User whose Acting_Profile is not a Managed_Owner_Profile of that Story, in a request that is not a Prefetch_Request, not the Preview, not an error render and not the Story_Ring. A view is recorded when and only when a Recorded_Story_View happens.
- **Viewer_List**: the list of profiles that viewed a Story, shown to the Owner only.
- **Story_Actions**: the Server_Actions that post and delete a Story.
- **Signed_File_URL**: a URL from `createSignedUrls` for a `private-media` path.
- **Stories_Flag**: `flags.stories` in `src/config/flags.ts`.
- **Story_Routes**: every route that shows story data: the Story_Viewer, the Story_Composer and any route added for them.
- **Privacy_Page**: the `/privacy` page and its `site.legal.privacyVersion`.
- **Baseline_Advisors**: the 6 `anon` and 28 `authenticated` function warnings plus leaked password protection.

## Requirements

### Area 1: Posting a story

### Requirement 1: Write a story

**User Story:** As an Owner, I want to post a photo, a line of text or both, so that I can share a moment for 24 hours.

#### Acceptance Criteria

1. THE App SHALL provide the Story_Composer as a signed in `(app)` screen that posts as the Acting_Profile, person or business.
2. THE Story_Composer SHALL accept a photo, a text of 1 to 280 characters, or both, and an optional Background_Name (open question 4).
3. IF a submitted Story has neither a photo nor a text, THEN THE Story_Actions SHALL refuse it with a translated field message.
4. IF the submitted text is empty after trimming, or longer than 280 characters, THEN THE Story_Actions SHALL refuse it with a translated field message.
5. THE Story_Actions SHALL validate `Story_Details` with a Zod schema on the server, and SHALL accept only Background_Names from the fixed list.
6. IF the submitted background is not a Background_Name, THEN THE Story_Actions SHALL refuse it, and WHEN a stored Story has an unknown background value, THE Story_Viewer SHALL render the default background.
7. THE App SHALL render every Background_Name with a CSS class and SHALL NOT use an inline style, because the CSP blocks inline styles.
8. THE App SHALL give text on every Background_Name a contrast ratio of at least 4.5:1, checked by a unit test that reads the colour pairs.
9. THE Story_Composer SHALL show the number of characters left, and SHALL prevent a second submit while a post is in progress.
10. IF the Acting_Profile already has the maximum number of Active_Stories (open question 5), THEN THE Story_Actions SHALL refuse a new Story with a translated message.

### Requirement 2: Choose who sees a story

**User Story:** As an Owner, I want to choose the audience of each story, so that a story reaches only the people I mean.

#### Acceptance Criteria

1. THE Story_Composer SHALL offer the audiences public, connections and chosen circles through the existing `AudienceFields`, and SHALL default to connections.
2. THE Story_Composer SHALL offer no group audience.
3. WHERE the Acting_Profile is a Business_Profile, THE Story_Composer SHALL offer the all followers audience as a circle choice.
4. IF the audience is circles and no circle is chosen, THEN THE Story_Actions SHALL refuse the post with a translated field message.
5. THE Story_Actions SHALL write the Story and its circle links in one call to `create_content_item`, and SHALL NOT write the item and the links in two requests.
6. IF the Database refuses a circle that the Acting_Profile does not own, THEN THE Story_Actions SHALL map the error through the Error_Map to a generic translated message that names no circle.

### Requirement 3: Upload the story photo

**User Story:** As an Owner, I want my story photo stored safely and without my location, so that a photo cannot leak where I am.

#### Acceptance Criteria

1. THE App SHALL add the image kind `story` to the existing upload pipeline, with the same target edge as a gallery photo.
2. THE Story_Actions SHALL check the file type from its bytes, remove EXIF and location data, resize it, encode it as WebP and refuse a file over the 3.5 MB limit, through the pipeline of decision 023.
3. THE Story_Actions SHALL store the file in `private-media` at `<Acting_Profile id>/story/<uuid>.webp`, with a name generated on the server.
4. IF the Database write fails after the file was stored, THEN THE Story_Actions SHALL remove the file and SHALL log only an error name or code.
5. IF the file is not a JPEG, PNG or WebP, or is over the limit, THEN THE Story_Actions SHALL refuse it with a translated message and SHALL store nothing.
6. THE `removeUnreferenced` sweep SHALL cover the `story` folder, and SHALL NOT remove a file that any row still references, nor a file less than one hour old.
7. THE `removeUnreferenced` sweep SHALL NOT be required to remove every eligible file in each run.

### Requirement 4: Post as the acting profile and trust nothing from the client

**User Story:** As a user who manages a business, I want a story posted as the profile I am acting as, so that it never appears under the wrong page.

#### Acceptance Criteria

1. THE Story_Actions SHALL read the Acting_Profile from the Acting_As_Helper and SHALL pass its id as `p_owner` to `create_content_item`.
2. THE Story_Actions SHALL ignore any owner id, file path or expiry sent by the client.
3. THE Database SHALL set `expires_at`, and THE Story_Actions SHALL NOT send an expiry.
4. IF the Database returns `acting.not_allowed` or any other error, THEN THE Story_Actions SHALL map the code through the Error_Map to a generic translated message and SHALL log only an error name or code.
5. WHEN a Story is posted, THE Story_Actions SHALL revalidate the paths that show stories.
6. WHILE the Stories_Flag is off, THE Story_Actions SHALL refuse to post and SHALL change nothing.

### Requirement 5: Delete a story

**User Story:** As an Owner, I want to delete a story at any time, so that I can take it back.

#### Acceptance Criteria

1. WHEN the Owner deletes a Story, THE Story_Actions SHALL delete the row owned by the Acting_Profile and SHALL then remove its file from `private-media`.
2. IF the id is not a uuid, the Story does not exist, or the Story is owned by a profile other than the Acting_Profile, THEN THE Story_Actions SHALL return the same translated not found message and change nothing.
3. IF the file removal fails, THEN THE Story_Actions SHALL leave the file for `removeUnreferenced`, SHALL log only an error name or code and SHALL still report the Story as deleted.
4. WHEN a Story is deleted, THE Database SHALL delete its `story_views` rows through the existing cascade.
5. THE App SHALL put the delete control behind the existing `ConfirmDialog`, and THE Story_Actions SHALL check `acts_as` and ownership on the server regardless of the dialog.
6. WHILE the Stories_Flag is off, THE Story_Actions SHALL refuse to delete.

### Requirement 6: Change the audience after posting (Optional)

**User Story:** As an Owner, I want to change who can see a story after posting, so that I can widen or narrow it.

#### Acceptance Criteria

1. WHERE changing the audience is built, THE Story_Actions SHALL call `set_item_audience` as the Acting_Profile, with the audience and chosen circles in one call.
2. WHERE changing the audience is built, THE App SHALL read the current audience and circle ids of the Story through `item_audience`.
3. WHERE changing the audience is built, THE Story_Actions SHALL treat a missing Story and a Story of another profile in the same way, with one translated not found message.

### Area 2: Where stories appear

### Requirement 7: One definition of an active story

**User Story:** As a viewer, I want an expired story to vanish everywhere, so that nothing outlives its 24 hours.

#### Acceptance Criteria

1. THE App SHALL decide whether a Story is active only through the pure function `isStoryActive(expiresAt, now)`.
2. WHEN `expiresAt` is later than `now`, THE `isStoryActive` function SHALL return true.
3. WHEN `expiresAt` equals `now`, THE `isStoryActive` function SHALL return false.
4. IF `expiresAt` is null, missing or not a valid timestamp, THEN THE `isStoryActive` function SHALL return false.
5. THE App SHALL filter Story_Row_Data with `isStoryActive` before it feeds the Home_Story_Row, the Story_Ring, the Story_Viewer, the profile page, the Preview and the Viewer_List.
6. THE `isStoryActive` function SHALL be tested at `now` one millisecond before, equal to, and one millisecond after `expires_at`.
7. THE App SHALL evaluate `now` once per request and SHALL pass it to every call in that request.

### Requirement 8: The story row on the home screen

**User Story:** As a signed in person, I want a row of the people and businesses with new stories for me, so that I can open them quickly without a feed.

#### Acceptance Criteria

1. THE `/home` screen SHALL show the Home_Story_Row above the existing content (open question 1).
2. THE Home_Story_Row SHALL start with the Add_Story_Entry for the Acting_Profile, which links to the Story_Composer, followed by the Acting_Profile's own Active_Stories ring when it has any.
3. THE Home_Story_Row SHALL then list accepted connections of the Acting_Profile and the businesses the Acting_Profile follows that have at least one Active_Story that this Acting_Profile may see.
4. THE App SHALL decide what the Acting_Profile may see through `page_items` for the Acting_Profile as viewer and SHALL NOT query `content_items` directly.
5. THE Home_Story_Row SHALL order Unseen_Ring entries before Seen_Ring entries, and SHALL order entries inside each group by the newest Active_Story first.
6. THE Home_Story_Row SHALL decide Unseen_Ring or Seen_Ring from the Acting_Profile's own `story_views` rows for the Active_Stories shown.
7. THE Home_Story_Row SHALL NOT rank by popularity, view count or any signal other than the order in criterion 5.
8. THE App SHALL build the Home_Story_Row with no database migration, making a bounded number of per owner visibility checks through `page_items` in each render (open question 3, decided: path (a)).
9. THE design SHALL state the exact owner cap and the exact number of queries per render for the Home_Story_Row.
10. WHEN no entry other than the Add_Story_Entry exists, THE Home_Story_Row SHALL show only the Add_Story_Entry and no empty slot, placeholder or message about hidden stories.
11. IF reading the Home_Story_Row data fails, THEN THE `/home` screen SHALL show the Add_Story_Entry only, and SHALL log only an error name or code.
12. THE Home_Story_Row SHALL be a horizontally scrollable row of links with `prefetch={false}`, each with a touch target of at least 44 px.
13. WHILE the Stories_Flag is off, THE `/home` screen SHALL show no Home_Story_Row.
14. THE App SHALL filter each Active_Story individually by the Acting_Profile's permission for that Story's audience, and SHALL list an Owner in the Home_Story_Row only when at least one of that Owner's Active_Stories passes.

### Requirement 9: The ring on the profile page

**User Story:** As a viewer, I want a ring on a profile photo when I may see that person's story, so that I know there is something to open.

#### Acceptance Criteria

1. WHEN the viewer may see at least one Active_Story of the page's profile, THE Public_Profile_Page SHALL draw the Story_Ring on the avatar of the profile header, and SHALL make it a link to the Story_Viewer with `prefetch={false}`.
2. THE Public_Profile_Page SHALL decide the ring from the rows `page_items` returns for the Acting_Profile (or `null` for a Signed_Out_Visitor) filtered by `isStoryActive`.
3. WHEN the viewer is a Signed_Out_Visitor, THE Public_Profile_Page SHALL draw the Story_Ring only for Active_Stories with audience public, as decided by `page_items` with a null viewer.
4. WHEN the viewer is the Owner or a Managed_Owner_Profile and the page has an Active_Story, THE Public_Profile_Page SHALL draw the Story_Ring and SHALL always draw it in the Seen_Ring state.
5. THE Public_Profile_Page SHALL NOT read `story_views` for a Signed_Out_Visitor.
6. THE profile page SHALL NOT record a view when it draws the Story_Ring.
7. WHILE the Stories_Flag is off, THE Public_Profile_Page SHALL draw no Story_Ring.

### Requirement 10: Rings and rows never hint

**User Story:** As an Owner, I want nobody to learn that a story exists unless they may see it, so that private stories stay silent.

#### Acceptance Criteria

1. IF the viewer may not see any Active_Story of a profile, THEN THE App SHALL render that profile's avatar and page exactly as it does for a profile with no story.
2. THE App SHALL show no Story_Ring, count, placeholder, empty slot, locked icon or message for a Story the viewer may not see.
3. THE App SHALL give two viewers who may not see a Story the same response for a profile with a hidden Story and a profile with no Story, including the same markup and the same response size within normal text variation.
4. THE Seen_Ring and the Unseen_Ring SHALL differ by more than colour, for example by a line style or a width, and SHALL each carry an accessible label from `t()`.
5. THE App SHALL show no count of stories or of unseen stories to any viewer other than the Owner (Requirement 21).
6. THE App SHALL show the Owner the total count of the Owner's own Active_Stories.
7. THE App MAY withhold the unseen count from the Owner.

### Area 3: The viewer

### Requirement 11: Open and move through stories

**User Story:** As a viewer, I want to open someone's stories and move through them, so that I can see what they shared.

#### Acceptance Criteria

1. THE Story_Viewer SHALL show one Owner's Active_Stories that the Acting_Profile may see, oldest first, as a full screen overlay (open question 2).
2. THE Story_Viewer SHALL show for each Story the Owner's avatar and name, the time posted in Nairobi_Time as a relative time, the Story_Label when there is one, and the photo or the text.
3. THE Story_Viewer SHALL provide next, previous and close controls that work with touch, keyboard (arrow keys and Escape) and a screen reader, each with a touch target of at least 44 px and an accessible name from `t()`.
4. WHEN the viewer moves past the last Story, THE Story_Viewer SHALL close.
5. THE Story_Viewer SHALL use the glass effect allowed by `design-system.md` and SHALL keep text at a contrast ratio of at least 4.5:1.
6. THE Story_Viewer SHALL move focus into the viewer when it opens and return focus to the control that opened it when it closes.
7. THE Story_Viewer SHALL show a photo with alternative text that does not describe a private detail, using the Owner's name and a translated "story photo" phrase.
8. WHILE the Stories_Flag is off, THE Story_Viewer route SHALL show the Not_Available_State.

### Requirement 12: Show the right label

**User Story:** As a viewer of a circle story, I want a short label that tells me why I see it, so that I understand it without learning who else sees it.

#### Acceptance Criteria

1. THE Story_Viewer SHALL take the Story_Label only from `story_label_kind` and `story_label_text` of the Story_Row_Data, through `storyLabelText`.
2. THE App SHALL NOT compute a label in TypeScript and SHALL NOT read `circles`, `circle_members` or `item_circles` to show one.
3. WHEN `story_label_kind` is `member_label`, THE Story_Viewer SHALL show the member label text.
4. WHEN `story_label_kind` is `only_for_you`, THE Story_Viewer SHALL show "Only for you" in the interface language.
5. WHEN `story_label_kind` is `shared_with_you`, THE Story_Viewer SHALL show "Shared with you" in the interface language.
6. WHEN `story_label_kind` is null, or the member label text is blank, THE Story_Viewer SHALL show no label.
7. THE Story_Viewer SHALL show one label per Story and never a list.

### Requirement 13: A story that is gone

**User Story:** As a viewer, I want a story that disappears while I look at it to end quietly, so that I am never told why.

#### Acceptance Criteria

1. IF a Story does not exist, has expired, was deleted, or is not visible to the Acting_Profile, THEN THE Story_Viewer route SHALL show the same Not_Available_State with the same status code and markup in every case.
2. WHEN a Story expires or is removed from the viewer while the Story_Viewer is open and the next request returns no row for it, THE Story_Viewer SHALL show the Not_Available_State or move to the next remaining Story.
3. IF the route is opened with an id that is not a valid uuid or a handle that does not exist, THEN THE Story_Viewer route SHALL show the same Not_Available_State.
4. THE Not_Available_State SHALL offer a link back to `/home` or to the profile page and SHALL reveal nothing about the reason.
5. THE Not_Available_State shown under criterion 2 SHALL be neutral and identical, in markup and status code, to the one shown for a Story that never existed.

### Requirement 14: Render story text as plain text

**User Story:** As a viewer, I want story text shown safely, so that nothing a user types can run.

#### Acceptance Criteria

1. THE App SHALL render story text and the member label as plain text through React text nodes.
2. THE App SHALL NOT use `dangerouslySetInnerHTML` in story code, checked by the existing `react/no-danger` lint rule.
3. THE App SHALL read only the allow listed `details` keys `image_path`, `text` and `background` from a Story row.

### Requirement 15: Automatic advance and progress bars (Optional)

**User Story:** As a viewer, I want stories to move on by themselves, so that I can watch hands free.

#### Acceptance Criteria

1. WHERE automatic advance is built, THE Story_Viewer SHALL move to the next Story after a fixed time shown by progress bars (open question 8).
2. WHERE automatic advance is built, WHILE the browser reports `prefers-reduced-motion: reduce`, THE Story_Viewer SHALL NOT advance by itself and SHALL NOT animate the bars.
3. WHERE automatic advance is built, THE Story_Viewer SHALL provide a pause control that works with touch and keyboard.

### Area 4: Acting profile, expiry and files

### Requirement 16: Decide visibility as the acting profile

**User Story:** As a user who manages a business, I want a story that is only for my business to stay hidden when I act as myself, so that profiles never mix.

#### Acceptance Criteria

1. THE App SHALL read every Story shown to a viewer through `page_items` (or the one function of open question 3) with the Acting_Profile id as the viewer, and SHALL NOT read `content_items` directly to decide what is shown.
2. WHEN the Acting_Profile is profile A, THE App SHALL show no Story that only profile B of the same login may see.
3. WHEN the Acting_Profile changes through the profile switcher, THE App SHALL show the stories for the newly acting profile and SHALL show nothing from the previous one.
4. THE App SHALL read the viewer id from the Acting_As_Helper on the server and SHALL NOT accept a viewer id from a query string, form field or cookie other than the Acting_Cookie validated by the Acting_As_Helper.
5. IF a signed in user has no Acting_Profile, THEN THE App SHALL treat the viewer as a Signed_Out_Visitor for stories.

### Requirement 17: Expired stories

**User Story:** As an Owner, I want my expired stories to disappear for everyone including me, so that the 24 hour promise holds.

#### Acceptance Criteria

1. THE App SHALL show no expired Story to any viewer, including the Owner, on the Home_Story_Row, the Story_Ring, the Story_Viewer, the profile page and the Preview (open question 6).
2. THE App SHALL apply `isStoryActive` to rows returned to the Owner as well as to rows returned to other viewers.
3. THE App SHALL NOT sign a file URL for an expired Story.

### Requirement 18: Sign story files only for decided rows

**User Story:** As a viewer, I want to see only the story photos I may see, so that no private photo is reachable.

#### Acceptance Criteria

1. THE `pathsToSign` function SHALL cover rows of type `story` as well as gallery and status, and SHALL return only a three part path whose middle part is the row's kind.
2. THE App SHALL create a Signed_File_URL only for a path taken from an Active_Story row already returned for the Acting_Profile.
3. THE App SHALL create Signed_File_URLs with the request's own session client, and SHALL NOT use the admin client.
4. WHEN a Prefetch_Request is made, THE App SHALL sign no URL.
5. IF a Signed_File_URL cannot be made, THEN THE Story_Viewer SHALL show a neutral placeholder and SHALL log only an error name or code.
6. THE App SHALL state in `docs/SECURITY.md` how long a Signed_File_URL stays usable after a removal from a circle or an expiry, and SHALL use a shorter lifetime for story files than 300 seconds when that needs no new code beyond a parameter.
7. THE App SHALL render story photos with a plain `<img>` or an `unoptimized` image and SHALL NOT send them through `/_next/image`.

### Area 5: Seen state and the viewer list

### Requirement 19: Record a view when a story is shown

**User Story:** As a viewer, I want a story I have seen marked as seen, so that the next ring shows what is new.

#### Acceptance Criteria

1. WHEN a Recorded_Story_View happens, THE View_Recorder SHALL insert `story_id` and `viewer_profile_id` into `story_views`, with the Acting_Profile as `viewer_profile_id`, and SHALL ignore a duplicate row.
2. THE View_Recorder SHALL record the view only for a Story that is shown, one view for each Story shown.
3. THE View_Recorder SHALL NOT send `viewed_at` or any column other than `story_id` and `viewer_profile_id`.
4. IF recording a view fails, THEN THE Story_Viewer SHALL still show the Story and SHALL log only an error name or code.
5. IF a view insert fails, THEN THE View_Recorder SHALL drop that view permanently, with no retry and no queue.
6. THE View_Recorder SHALL run after the response is sent or in a client call that does not block showing the Story, and SHALL NOT delay the first paint.

### Requirement 20: Record nothing in the wrong cases

**User Story:** As an Owner, I want the viewer list to be accurate, so that every name on it really saw the story.

#### Acceptance Criteria

1. THE View_Recorder SHALL NOT record a view for the Owner or for any Managed_Owner_Profile of the Story.
2. THE View_Recorder SHALL NOT record a view for a Signed_Out_Visitor.
3. THE View_Recorder SHALL NOT record a view in the Preview.
4. THE View_Recorder SHALL NOT record a view for a Prefetch_Request.
5. THE View_Recorder SHALL NOT record a view for an error render or the Not_Available_State.
6. THE View_Recorder SHALL NOT record a view when the Story_Ring is drawn, when the Home_Story_Row is built, or when a profile page loads.
7. THE decision whether a Recorded_Story_View happened SHALL be one pure function with unit tests for each case in criteria 1 to 6 and the positive case.
8. THE Preview code SHALL NOT import the View_Recorder, and the View as Silence_Test SHALL keep passing.

### Requirement 21: The viewer list, for the owner only

**User Story:** As an Owner, I want to see who viewed each of my active stories, so that I know my story was seen.

#### Acceptance Criteria

1. WHEN the Owner opens one of their own Active_Stories, THE Story_Viewer SHALL show the number of viewers and the Viewer_List with each viewer's name and avatar, taken through `getCardProfiles` (open question 7).
2. THE App SHALL read `story_views` for the Viewer_List only when the Acting_Profile is the Owner, and SHALL show no count or list to any other viewer.
3. WHEN a viewer was removed from a circle or stopped being a connection after viewing, THE Viewer_List SHALL still show that viewer, and THE App SHALL tell the viewer nothing.
4. THE Viewer_List SHALL show no circle name, circle id or audience of the Story for any viewer.
5. WHEN a viewer's profile can no longer be read, THE Viewer_List SHALL show a translated neutral name and SHALL NOT fail.
6. IF reading the Viewer_List fails, THEN THE Story_Viewer SHALL show the Story without the viewer count and without the list, and SHALL log only an error name or code.
7. WHERE the Viewer_List is cut (Requirement 35), THE View_Recorder SHALL still record views.

### Requirement 22: Say that viewers are named

**User Story:** As a user, I want to be told that story viewers are shown to the story owner, so that I can decide to watch.

#### Acceptance Criteria

1. THE Privacy_Page SHALL contain one plain line, in English and Swahili, saying that the owner of a story can see the names of the people who viewed it.
2. WHEN the Privacy_Page line is added, THE App SHALL bump `site.legal.privacyVersion`.
3. THE `docs/LEGAL.md` file SHALL record viewer visibility, the retention of expired stories and their files, and that there is still no report or block function.
4. THE App SHALL reuse the existing terms and privacy acceptance flow for a new version, and SHALL change nothing else in it.

### Area 6: View as and the shared page

### Requirement 23: One story renderer for the page and the preview

**User Story:** As an Owner, I want the profile page and View as to show a story the same way, so that the preview is true.

#### Acceptance Criteria

1. THE App SHALL register a `story` renderer in `RENDERERS` in the shared registry, so that `ProfileSections` and the Preview show the same story card.
2. THE `story` renderer SHALL show the simulated or real viewer's Story_Label through `storyLabelText`, the text, and the photo when a Signed_File_URL is given.
3. THE `story` renderer SHALL be a pure component that reads no database and makes no request.
4. THE `story` renderer SHALL NOT open a viewer that records a view when it runs in the Preview.
5. THE existing View as Silence_Test and `registry.test.ts` SHALL keep passing.

### Requirement 24: The preview is read only

**User Story:** As an Owner, I want View as to show exactly what a connection or a stranger would see without any trace, so that I can check my audiences.

#### Acceptance Criteria

1. WHEN the Owner previews the page as a simulated viewer, THE Preview SHALL show a story row if and only if `view_as` returned that row for the simulated viewer AND `isStoryActive` returns true for it.
2. THE Preview SHALL NOT show any row that `view_as` did not return.
3. THE Preview SHALL record no view and SHALL show no add control, delete control or Viewer_List.
4. THE Preview SHALL sign a file only for a story row `view_as` returned, using the Owner's session.
5. THE Preview SHALL show the member label, "Only for you" or "Shared with you" that the simulated viewer would see, and no more.
6. THE Preview SHALL NOT show a Story to the Owner that the simulated viewer could not see.

### Area 7: Routes, caching, silence, English and Swahili

### Requirement 25: Caching and indexing of story routes

**User Story:** As an Owner, I want story pages kept out of caches and search engines, so that nothing outlives its audience.

#### Acceptance Criteria

1. THE App SHALL send `Cache-Control: private, no-store` on every Story_Route and on every route that shows a Story_Ring or Home_Story_Row.
2. THE App SHALL add every Story_Route that is an `(app)` route to `src/lib/pwa/network-only.ts`, and SHALL state in the design how a route nested under a handle is made network only.
3. THE App SHALL redirect a Signed_Out_Visitor to sign in on every Story_Route.
4. THE Story_Ring on `/[handle]` is not a Story_Route, and THE Public_Profile_Page SHALL keep showing a Signed_Out_Visitor the Story_Ring for public Active_Stories only (Requirement 9.3).
5. THE App SHALL mark every Story_Route `noindex` and SHALL add it to the `robots.ts` disallow list.
6. THE service worker SHALL cache no story page, story file or Signed_File_URL.
7. THE App SHALL add every new Story_Route to `APP_ROUTES` in `proxy.ts` where it is an `(app)` route, with a test.

### Requirement 26: No prefetch

**User Story:** As a user, I want a story to be opened and recorded only when I choose it, so that loading a page never marks a story seen.

#### Acceptance Criteria

1. THE App SHALL render every `<Link>` that opens a story with `prefetch={false}`.
2. WHEN a Prefetch_Request reaches a Story_Route, THE App SHALL read no story data, sign no URL and record no view.

### Requirement 27: Stories create no notifications

**User Story:** As an Owner, I want no one to be notified about my stories, so that they stay quiet.

#### Acceptance Criteria

1. WHEN a Story is posted, deleted or viewed, or a circle changes, THE App SHALL create no Notification.
2. THE story code SHALL NOT import or mention the `notifications` table or `record_profile_view`.

### Requirement 28: The stories flag

**User Story:** As the product owner, I want stories off until they are proven, so that a broken story never reaches a user.

#### Acceptance Criteria

1. WHILE the Stories_Flag is off, THE App SHALL show no story UI: no Home_Story_Row, no Story_Ring, no Story_Composer entry and no Story_Viewer content.
2. WHILE the Stories_Flag is off, THE Story_Actions SHALL refuse every call and SHALL change nothing.
3. WHILE the Stories_Flag is off, THE story rows of the Preview and the profile page SHALL show as they do today (the generic card), and the existing `flags.test.ts` SHALL be updated to the new value only when the flag is turned on.
4. THE developer SHALL turn the Stories_Flag on only after the posting, viewing and privacy tests pass.

### Requirement 29: Every string in English and Swahili

**User Story:** As a Swahili speaking user, I want stories in Swahili, so that Pavio works in my language.

#### Acceptance Criteria

1. THE App SHALL read every new string through `t()`, with the same keys in `en.ts` and `sw.ts`.
2. THE developer SHALL list the new Swahili strings in the pull request for Dominic's review.
3. THE second native speaker check in `docs/LEGAL.md` MAY remain open, and THE developer SHALL list it in the pull request as a documentation tracker only, with no automated enforcement and no blocking of merge or launch checks.
4. THE App SHALL show every story screen without horizontal scrolling on a 360 px phone, in both languages.

### Requirement 30: The handle `stories`

**User Story:** As a profile owner, I want my handle never taken by a route, so that my page address always works.

#### Acceptance Criteria

1. THE App SHALL NOT add a top level route named `stories` unless open question 2 chooses one.
2. IF a top level `/stories` route is added, THEN THE developer SHALL check that no profile already uses the handle `stories`, SHALL add the reserved word in a migration after Dominic approves it, and SHALL update `01_schema.test.sql` and the `reserved-handles.test.ts` coverage.

### Requirement 31: Acting profile, silence and security checks

**User Story:** As the product owner, I want checks that fail when story code reads what it must not, so that a leak cannot be added by accident.

#### Acceptance Criteria

1. THE story code SHALL NOT read `circles`, `circle_members` or `item_circles`, and SHALL NOT import the admin client.
2. THE story code SHALL NOT log `error.message` and SHALL log only an error name or code.
3. THE story code SHALL render no `<Link>` without `prefetch={false}`.
4. THE story code SHALL read `story_views` only in the View_Recorder, the seen state read of the Acting_Profile and the Owner's Viewer_List.
5. THE story code SHALL import `createSignedUrl` and `createSignedUrls` only through `src/features/content/storage.ts`.
6. THE Silence_Test for stories SHALL fail whenever any rule above is broken, whether or not a self test exists for that rule, with a self test for each rule in the style of Specs 02 to 07.
7. IF a rule has no self test, THEN THE developer SHALL treat that as a separate test suite defect.

### Tests, documents, things only Dominic can do, reviews and the pull request

### Requirement 32: Tests

**User Story:** As the product owner, I want proof the rules hold, so that I can trust the release.

#### Acceptance Criteria

1. THE developer SHALL add Vitest tests for: `isStoryActive` at the expiry boundary (Requirement 7.6), Story_Details validation and the Background_Name list, the row to view model, the label text for `member_label`, `only_for_you`, `shared_with_you` and none, the ring state and ordering logic, and the Story_Actions for bad ids, a wrong owner, no circles chosen, a bad file and cleanup on failure.
2. THE developer SHALL add a Vitest test for every case in Requirements 19 and 20 where a view must or must not be recorded.
3. THE developer SHALL add a test that, when acting as profile A, a Story that only profile B of the same login may see is never shown (Requirement 16.2).
4. THE developer SHALL add a Silence_Test for Requirement 31 that scans the story code.
5. THE developer SHALL run the pgTAP files `07_content_can_view`, `10_story_labels`, `11_view_as`, `15_storage` and `20_circle_silence`, and SHALL add pgTAP tests for any migration, including that a new function returns nothing the viewer may not see and no circle name or id.
6. WHERE a migration touches a policy, `can_view` or a function that decides visibility, THE developer SHALL run the story label, visibility, circle privacy and View as property files once.
7. THE developer SHALL add Playwright checks for signed out access to the Story_Routes (a redirect or public only content, `Cache-Control: no-store`, nothing in the service worker cache), and SHALL ship these signed out checks in every case.
8. WHERE no login that exposes no secret exists, THE developer SHALL record a skip with the reason for the signed in Playwright flow only.
9. WHERE a login that exposes no secret exists, THE developer SHALL add the signed in Playwright flow.
10. THE developer SHALL run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the Playwright suite and the advisors once at the end, and SHALL run only the checks for what changed after each task.
11. THE developer SHALL treat an advisor result beyond the Baseline_Advisors as a finding unless the design planned it.
12. THE developer SHALL NOT run the full property suite as a routine check, and SHALL NOT weaken or delete a failing test.

### Requirement 33: Migrations need approval

**User Story:** As Dominic, I want to approve any migration before it is applied, so that the shared database never moves unseen.

#### Acceptance Criteria

1. THE developer SHALL add no migration without Dominic's written approval, and SHALL give the reason, the SQL and the tests first.
2. IF Dominic approves a migration, THEN THE developer SHALL follow the migration workflow in `supabase.md` and AGENTS.md (apply, fetch, advisors, types, pgTAP, commit).
3. WHERE a new database function is added, THE Database SHALL declare it `stable`, security definer, with `search_path = ''`, fully qualified names, execute revoked from public and granted only to the roles that need it.
4. WHERE a new database function is added, THE Database SHALL call `can_view` and `story_label` for visibility and label text and SHALL NOT re implement either.

### Requirement 34: Documents, reviews and the pull request

**User Story:** As Dominic, I want the documents, reviews and pull request complete, so that I can review and merge.

#### Acceptance Criteria

1. THE developer SHALL update `PROGRESS.md` (and correct its stale "Next" section), `DEVLOG.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md` (story routes, the acting profile rule, the signed URL window, view recording), `docs/LEGAL.md` (Requirement 22.3) and `docs/future-features.md` (video, replies, auto advance, archive, deleting expired files).
2. THE developer SHALL update `docs/DATABASE.md` only if a migration is added, and `AGENTS.md` only if a command changed.
3. THE developer SHALL write the decision records from `docs/decisions/034-...md` onward for each meaningful choice.
4. THE developer SHALL run `privacy-reviewer` (who can see a story and its file, labels, the acting profile, the viewer list, View as, caching), `security-reviewer` (upload, actions, ids from the client, signed URLs) and `design-reviewer` (screenshots of the row, rings, viewer, composer and viewer list, in light and dark, on phone and desktop), and SHALL fix every Critical and High finding.
5. THE developer SHALL follow `git.md`: atomic Conventional Commits staged by path (including `docs/kiro-prompts/08-stories.md`), the branch pushed, and a pull request titled `Spec 08: Stories` with the required headings.
6. THE developer SHALL open the pull request only after Spec 07 is merged into `main`, and SHALL then stop for Dominic to review and merge.

### Requirement 35: Cut order

**User Story:** As Dominic, I want a fixed order for what to cut if time runs short, so that the privacy rules are never traded for features.

#### Acceptance Criteria

1. IF time runs short, THEN THE developer SHALL cut in this order: automatic advance and progress bars (Requirement 15), changing the audience after posting (Requirement 6), the Viewer_List while keeping view recording (Requirement 21), the Home_Story_Row while keeping the Story_Ring (Requirement 8).
2. THE developer SHALL NOT cut the audience checks (Requirements 2, 10 and 16), expiry filtering (Requirement 7 and 17), the labels (Requirement 12), View as (Requirements 23 and 24) or the reviews (Requirement 34).
3. WHEN a requirement is cut, THE developer SHALL record it in `docs/future-features.md` and in the pull request.

### Things only Dominic can do

### Requirement 36: Demo content and approvals (needs Dominic)

**User Story:** As Dominic, I want exact steps for what only I can do, so that I can review stories by eye.

#### Acceptance Criteria

1. THE developer SHALL give Dominic exact numbered steps, then stop and ask, for each of: running the seed against the hosted project so active stories exist (Amina's family story, Kahawa Corner's follower story and Zawadi's expired story), and approving any migration.
2. THE developer SHALL NOT run the seed against the hosted project without Dominic's approval.
3. THE developer SHALL NOT invent, print or commit a credential.

## Open questions

All questions are resolved. The criteria that name a question use the answer below.

1. **Where do the story row and the ring sit?** Resolved: the Home_Story_Row at the top of `/home`, and the ring on the avatar in `ProfileHeader`. No new navigation.
2. **What is the viewer's route?** Resolved: `/[handle]/stories`, a route under the handle, so no new reserved word and no migration. It opens as an overlay from the ring. The design must say how `proxy.ts` and `network-only.ts` cover a two segment path. Every Story_Route redirects a Signed_Out_Visitor to sign in, so the public story case for signed out visitors applies only to the ring on `/[handle]`.
3. **How is the home row built?** Resolved: path (a), no migration. The App checks at most 20 owners (accepted connections and followed businesses, newest relationship first) with `page_items`, plus one read of the Acting_Profile's `story_views`. The design states the exact owner cap and query count (Requirement 8.9). Path (b), a new function, is not a choice.
4. **Photo only, text only, or both in the composer?** Resolved: both, with at least one required.
5. **How many active stories may one profile have?** Resolved: 10, checked in the Story_Actions by counting the Acting_Profile's Active_Stories through `page_items`. This is an app rule, and two simultaneous posts could pass it by one (a stated shortcut).
6. **Does the owner keep any view of expired stories?** Resolved: no. Expired stories vanish for the Owner too (Requirement 17), and the files stay until a later cleanup recorded in `docs/future-features.md`.
7. **Does the viewer list show in the first version?** Resolved: yes. It is cut before the Home_Story_Row, and views are still recorded.
8. **Is automatic advance wanted?** Resolved: no. The first version moves on tap or key only. It is the first thing cut.
