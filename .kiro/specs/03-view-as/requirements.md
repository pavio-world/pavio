# Requirements Document

## Introduction

Spec 00 put the privacy engine in the database: `can_view` decides what any viewer may see, and `view_as` lets the owner of a page ask that same rule what a chosen viewer would see. Spec 01 built the app shell and acting as. Spec 02 built the profile page, relationships and circles. Spec 03 builds the screen that uses `view_as`: the owner of a page picks a viewer (a stranger, one of their connections, a member of one of their circles, or for a business one of its followers) and sees the page as that viewer would see it, clearly marked as a preview.

"View as" is not `can_view`. It never decides visibility. It calls the existing `view_as` function once, on the owner's behalf, and renders exactly the rows that come back. It must never show the owner more than the chosen viewer could see, and it must leave no trace: no notification, no profile view, no story view.

This spec also builds a small section renderer registry in `src/features/view-as/`. Later specs (writing, gallery, status, stories, vouches) add one renderer each to that registry and change nothing else. Until they do, a generic card shows every row.

This spec builds no content, stories, vouches, search, notifications, photo upload or demo account buttons, and it adds no database migration unless a real gap is found in `view_as` or `page_items`.

Done means: as Amina I open my own page, press View as, and choose "A stranger", then a connection, then a member of one of my circles. Each time the preview shows my page the way that person would see it, clearly marked as a preview, with nothing in it that changes data. A viewer who cannot see an item does not see it in the preview either. The type check, unit tests, lint, build, Playwright suite and advisors pass, and the privacy, security and design reviews have no open Critical or High finding.

Sources of truth, in order: `.kiro/steering/product.md` and `privacy.md`, then the other steering files, `AGENTS.md`, the docs in `docs/`, decision 002, and the Spec 00, 01 and 02 requirements and designs. Database facts below come from the applied migrations `20261126032421_create_page_items_and_view_as.sql` (`private.page_items`, `public.page_items`, `public.view_as`), `20261126024737_create_story_label.sql` and `20261126044755_create_profile_views.sql`, and from `src/lib/supabase/types.ts`. Application facts come from the code on `main` after spec 02 (pull request #4).

Seven questions (a to g) were open and are now settled. Each decision is recorded under **Decisions** at the end, and the criteria below state the chosen behaviour.

## Glossary

- **App**: the Next.js application under `src/`.
- **Database**: the hosted Supabase Postgres project `pavio`.
- **Owner**: the Person_Profile or Business_Profile whose page is previewed. In this spec the Owner is always the Acting_Profile.
- **Signed_Out_Visitor**: a browser with no valid Supabase session.
- **Signed_In_User**: a browser with a valid Supabase session.
- **Onboarded_User**: a Signed_In_User who has a Person_Profile and the current terms acceptances (Spec 01).
- **Person_Profile** and **Business_Profile**: rows of `public.profiles` with type `person` or `business`.
- **Managed_Profile**: any profile that `public.my_profiles()` returns for the Signed_In_User.
- **Acting_Profile**: the Managed_Profile the Signed_In_User acts as, returned by `getActingContext()` in `src/features/acting-as/helper.ts` (the Acting_As_Helper). The `pavio_acting` cookie is only a hint.
- **Profile_Switcher**: `src/components/profile-switcher.tsx`, mounted in the App_Shell.
- **App_Shell**: the layout of the `(app)` route group, `src/app/(app)/layout.tsx`.
- **Public_Profile_Page**: the page at `/[handle]` in the `(public)` route group (Spec 02).
- **Page_Profile**: the profile whose Public_Profile_Page is open.
- **Edit_Entry**: the link to `/edit` or `/business/edit` that `src/app/(public)/[handle]/page.tsx` computes as `editHref`. It is set only when `ctx.acting.profileId` equals the Page_Profile id.
- **View_As_Entry**: the new link on the Public_Profile_Page that opens the Preview_Screen, shown under the same condition as the Edit_Entry.
- **Public_Profile_Fields**: the columns in `PUBLIC_PROFILE_COLUMNS` (`src/lib/supabase/columns.ts`), and the category in `public.business_details`.
- **Relationship_Counts**: the output of `public.relationship_counts(p_profile_id)`: `connections` and `followers`, with no ids.
- **Relationship_Button**: the control in the Public_Profile_Page header that shows the Acting_Profile's relationship with the Page_Profile and offers the next action (Spec 02).
- **Relationship_View**: one row of `public.my_relationships(p_acting)`: relationship id, type, direction (`outgoing` or `incoming`), status, and the other profile's id, handle, display name and type.
- **Preview_Screen**: the new `(app)` screen that shows the Owner's page as a Simulated_Viewer would see it.
- **Preview_Route**: the route of the Preview_Screen: `/view-as`, with the chosen viewer in the query parameter `viewer` (decision a).
- **Simulated_Viewer**: the viewer the Owner chose: a Stranger_Viewer, or one Eligible_Viewer.
- **Stranger_Viewer**: the Simulated_Viewer that stands for a Signed_Out_Visitor, passed to `view_as` as a null `p_simulated_viewer`. A Signed_In_User with no relationship to the Owner is evaluated by the Database exactly as a Stranger_Viewer, because `private.can_view` treats an unrelated viewer and a null viewer alike for public items.
- **Viewer_Kind**: one of `stranger`, `connection` or `follower`.
- **Eligible_Viewer**: a profile that is the other party of a Relationship_View of the Acting_Profile that is either a Connection with status `accepted`, or, when the Acting_Profile is a Business_Profile, a Follow with direction `incoming`.
- **Viewer_Picker**: the control on the Preview_Screen with which the Owner chooses the Simulated_Viewer.
- **Circle_Filter**: the part of the Viewer_Picker that narrows the one flat list of Eligible_Viewers to the members of one of the Owner's own circles, or back to all (decision c).
- **Viewer_Resolver**: the pure function that turns the raw `viewer` value and the list of Eligible_Viewers into a Simulated_Viewer.
- **Option_Builder**: the pure function that turns the Relationship_Views and the Acting_Profile type into the list of Viewer_Picker options.
- **View_As_Function**: the Database function `public.view_as(p_owner_profile_id uuid, p_simulated_viewer uuid)`. It is `stable`, `security definer`, executable by `authenticated` only, raises `PT403 view_as.not_owner` when `acts_as(p_owner_profile_id)` is false, and returns rows of `private.page_items(owner, viewer)`.
- **View_As_Row**: one row returned by the View_As_Function: `section`, `item_id`, `content_type`, `author_profile_id`, `subject_profile_id`, `audience`, `details`, `body`, `top8_position`, `created_at`, `expires_at`, `story_label_kind`, `story_label_text`.
- **Section**: the `section` value of a View_As_Row: `content` (the Owner's content items), `top8` (the Owner's Top 8 vouches) or `received` (vouches the Owner received that the Owner has not hidden).
- **Story_Label**: the pair `story_label_kind` (`member_label`, `only_for_you` or `shared_with_you`) and, for `member_label` only, `story_label_text`.
- **Row_Grouper**: the pure function that groups View_As_Rows by Section and keeps the returned order.
- **Section_Registry**: the map in `src/features/view-as/` from a Section and content type to a Section_Renderer.
- **Section_Renderer**: a pure display component that takes plain props and fetches nothing.
- **Generic_Card**: the Section_Renderer used for any Section or content type that has no registered renderer. It shows the content type, the date and a text excerpt (decision d).
- **Preview_Header**: the part of the Preview_Screen that shows the Owner's name, handle, avatar, tags, bio, category, location and Relationship_Counts.
- **Preview_Banner**: the persistent banner at the top of the Preview_Screen that says "Previewing as <who>".
- **Preview_State_Function**: the pure function that turns the Simulated_Viewer and the grouped rows into the state the Preview_Screen renders.
- **Circle**, **Private_Name**, **Member_Label**, **All_Followers_Circle**: as defined in Spec 02. The Private_Name is shown to the Owner only.
- **Error_Map**: `mapDbError` in `src/lib/supabase/errors.ts`, which turns a database error code and message into a String_Catalogue key.
- **String_Catalogue**: `src/config/strings/en.ts` and `src/config/strings/sw.ts`, read through `t()` in `src/lib/i18n`.
- **Interface_Language**: `en` or `sw`, the language the App shows to the current Signed_In_User (Spec 01).
- **Service_Worker**: the Serwist worker served from `/serwist/sw.js` (Spec 01).
- **Network_Only_List**: `NETWORK_ONLY_PREFIXES` in `src/lib/pwa/network-only.ts`.
- **App_Route_List**: `APP_ROUTES` in `src/proxy.ts`, which drives the signed out redirect to `/sign-in?next=` and the `Cache-Control: private, no-store` header through `isAppRoute`.
- **Reserved_Handles**: the rows of `public.reserved_handles`, 33 words today.
- **Route_Coverage_Test**: `src/lib/supabase/reserved-handles.test.ts`. It requires a reserved word only for a top level name that matches the handle format `^[a-z][a-z0-9_]{2,29}$`.
- **Advisor_Baseline**: the security advisor output of exactly 6 `anon` function warnings, 28 `authenticated` function warnings and the leaked password protection warning.
- **Unit_Suite**, **E2E_Suite**, **pgTAP_Suite**, **Property_Suite**: the Vitest unit project (`npm test`), Playwright (`npm run test:e2e`), `supabase/tests/` and `tests/property/`.
- **Dominic_Steps**: the steps that only Dominic can do (Requirement 26).

## Requirements

### Area 1: Where View as lives

### Requirement 1: The View as entry on your own page

**User Story:** As the owner of a page, I want a View as link on my own page, so that I can reach the preview in one tap and never see it on anyone else's page.

#### Acceptance Criteria

1. WHEN an Onboarded_User opens a Public_Profile_Page and the Acting_Profile id equals the Page_Profile id, THE App SHALL show the View_As_Entry as a link to the Preview_Route.
2. IF the Acting_Profile id differs from the Page_Profile id, THEN THE App SHALL render no View_As_Entry, including when the Page_Profile is another Managed_Profile of the same Signed_In_User.
3. IF the Viewer is a Signed_Out_Visitor or a Signed_In_User who is not an Onboarded_User, THEN THE App SHALL render no View_As_Entry.
4. WHILE the Acting_Profile is a Business_Profile and the Page_Profile is that Business_Profile, THE App SHALL show the View_As_Entry to an owner and to a manager alike.
5. THE App SHALL decide whether to show the View_As_Entry on the server, from the same Acting_As_Helper result that sets the Edit_Entry, and SHALL not decide it from the `pavio_acting` cookie value directly.
6. THE View_As_Entry SHALL be a link with a translated label and a touch target of at least 44 px.
7. THE View_As_Entry SHALL appear next to the Edit_Entry and SHALL not change the content of the Public_Profile_Page for any Viewer other than the Owner.

### Requirement 2: The preview route

**User Story:** As a signed in person, I want the preview to be a private screen of the app, so that nobody else can open it and it is never stored or indexed.

#### Acceptance Criteria

1. THE App SHALL serve the Preview_Screen from a route in the `(app)` route group.
2. WHEN a Signed_Out_Visitor requests the Preview_Route or a path under it, THE App SHALL redirect to `/sign-in?next=<path and query>`, with `next` set to the exact requested path and query, through `isAppRoute` in `src/proxy.ts`.
3. THE App SHALL add the first segment of the Preview_Route to the App_Route_List, the Network_Only_List and the `disallow` list in `src/app/robots.ts`, and SHALL leave it out of `src/app/sitemap.ts`.
4. THE Preview_Screen SHALL carry the `robots` metadata value `noindex` and a static page title that holds no profile name, circle name or viewer name.
5. WHEN a Signed_In_User who is not an Onboarded_User requests the Preview_Route, THE App_Shell SHALL redirect to `/onboarding`, as it does for every other `(app)` route.
6. THE developer SHALL add no reserved handle for the first segment `view-as`, because the hyphen means it does not match the handle format `^[a-z][a-z0-9_]{2,29}$`, which is a fixed test applied once to decide whether a route word needs reserving.
7. THE Route_Coverage_Test SHALL pass without change, because it requires a reserved word only for a top level name that matches the handle format, and `view-as` does not.
8. THE App SHALL take the Owner from the Acting_As_Helper and SHALL take no Owner id, handle or profile id from the URL, a form field or the request body.

### Requirement 3: Acting profile and ownership

**User Story:** As a person who manages a business page, I want the preview to follow the profile I am acting as, so that I preview the right page and cannot preview anyone else's.

#### Acceptance Criteria

1. WHEN the Preview_Screen is requested, THE App SHALL read the Acting_Profile on the server through `getActingContext()` and SHALL use its `profileId` as `p_owner_profile_id`.
2. WHILE the Acting_Profile is a Business_Profile, THE Preview_Screen SHALL preview the Business_Profile page.
3. WHILE the Acting_Profile is a Person_Profile, THE Preview_Screen SHALL preview the Person_Profile page.
4. IF `getActingContext()` returns no context, THEN THE App SHALL redirect to `/onboarding`.
5. WHEN the Signed_In_User changes the Acting_Profile through the Profile_Switcher while the Preview_Screen is open, THE Preview_Screen SHALL preview the new Acting_Profile and SHALL validate the chosen Simulated_Viewer again against the new Acting_Profile's Eligible_Viewers (Requirement 6).
6. IF the View_As_Function raises `PT403` with message `view_as.not_owner`, THEN THE Error_Map SHALL map the error to the translated key `viewAs.error.notOwner`, and THE Preview_Screen SHALL show that message in place of the page sections.
7. THE App SHALL not rely on the View_As_Function alone to enforce ownership, because the Owner is read from the Acting_As_Helper before the call (criterion 1).

### Area 2: The viewer picker

### Requirement 4: Viewer options

**User Story:** As a page owner, I want to choose among the people who could actually see my page differently, so that I can check each face of my page.

#### Acceptance Criteria

1. THE Viewer_Picker SHALL always offer the option "A stranger", which selects the Stranger_Viewer.
2. WHILE the Acting_Profile is a Person_Profile, THE Option_Builder SHALL offer one option for each Relationship_View of type `connection` with status `accepted`.
3. WHILE the Acting_Profile is a Business_Profile, THE Option_Builder SHALL offer one option for each Relationship_View of type `connection` with status `accepted` and one option for each Relationship_View of type `follow` with direction `incoming`.
4. THE Option_Builder SHALL offer no option for a Relationship_View with status `pending` or `declined`, for an outgoing `follow`, or for a profile that is not an Eligible_Viewer.
5. THE Option_Builder SHALL label each connection or follower option with the display name and handle from the Relationship_View, and SHALL mark each option with its Viewer_Kind (`connection` or `follower`).
6. THE Option_Builder SHALL list each profile at most once and SHALL order the options by display name, then profile id.
7. THE App SHALL read the Relationship_Views once for the Preview_Screen, through `public.my_relationships` with the Acting_Profile id from the Acting_As_Helper.
8. THE Viewer_Picker SHALL offer no search field and no way to choose a profile that is not an Eligible_Viewer.
9. THE Viewer_Picker SHALL show one short translated line saying that anyone who is not connected to the Owner sees what a signed out visitor sees.
10. WHEN the Acting_Profile has no Eligible_Viewer, THE Viewer_Picker SHALL offer only "A stranger".
11. THE Option_Builder SHALL be a pure function with no database, network or React dependency.
12. WHEN the Acting_Profile has no Eligible_Viewer, THE Viewer_Picker SHALL show a translated line that states the Owner has no eligible viewers to preview as yet, and that line SHALL be a separate string from the line of criterion 9 (decision e).
13. WHEN the Preview_Route is opened without a `viewer` value, THE Viewer_Picker SHALL select "A stranger", and THE App SHALL store the last Simulated_Viewer nowhere (no cookie, local storage or database row), so that each visit starts on "A stranger" (decision f).

### Requirement 5: Choosing a viewer through a circle

**User Story:** As a page owner, I want to choose a viewer from one of my circles, so that I can see what the people in that circle see.

#### Acceptance Criteria

1. THE Viewer_Picker SHALL show all Eligible_Viewers in one flat list, and SHALL provide the Circle_Filter so that the Owner can narrow that list to the members of one of the Owner's own Circles (decision c).
2. THE App SHALL read the Owner's Circles through the Server_Client under the existing `circles` policies, and the members of a Circle through the existing `circle_members` policies, which allow only the Circle owner to read them.
3. THE Viewer_Picker SHALL show a Circle by its Private_Name to the Owner, and SHALL show the All_Followers_Circle with its translated name from the String_Catalogue, not with the stored Private_Name text (Spec 02 Requirement 7.4).
4. THE Viewer_Picker SHALL offer for a Circle only those members who are also Eligible_Viewers.
5. WHEN the Acting_Profile is a Business_Profile and the Owner chooses the All_Followers_Circle, THE Viewer_Picker SHALL offer the Business_Profile's followers, taken from the incoming `follow` Relationship_Views, because the Database computes that Circle's members from current follows and stores no `circle_members` rows for it.
6. THE App SHALL treat a Simulated_Viewer chosen through a Circle exactly like one chosen without a Circle: the same validation (Requirement 6) and the same single call to the View_As_Function.
7. THE App SHALL show a Private_Name, a Member_Label or a Circle count only in the Viewer_Picker, which only the Owner can load, and in no other part of the Preview_Screen.
8. WHEN the Owner narrows the list to a Circle that has no member who is an Eligible_Viewer, THE Viewer_Picker SHALL show a translated "no one here yet" line for that Circle.
9. THE Viewer_Picker SHALL list each Eligible_Viewer once, whether the Eligible_Viewer belongs to no Circle, one Circle or several, and SHALL not group the list by Circle.

### Requirement 6: Server side validation of the simulated viewer

**User Story:** As Dominic, I want the viewer id from the browser checked on the server before it reaches the database, so that a forged id can never be used.

#### Acceptance Criteria

1. THE Viewer_Resolver SHALL validate the raw `viewer` value with the shared Zod `uuidSchema` from `src/lib/validation.ts`.
2. THE Viewer_Resolver SHALL accept a uuid only when it equals the `other_profile_id` of one Eligible_Viewer computed from the Relationship_Views of the same request for the current Acting_Profile.
3. WHEN the `viewer` value is absent, THE Viewer_Resolver SHALL return the Stranger_Viewer.
4. IF the `viewer` value is present and is not a uuid, or is a uuid that is not an Eligible_Viewer, THEN THE Viewer_Resolver SHALL return the Stranger_Viewer and the Preview_Screen SHALL show one translated notice that the chosen person is not one of the Owner's connections or followers.
5. IF the `viewer` value is present and invalid, THEN THE App SHALL call the View_As_Function with a null `p_simulated_viewer` and SHALL never pass the invalid value to the Database.
6. THE notice of criterion 4 SHALL be identical for a uuid that matches no profile and for a uuid that matches a profile that is not an Eligible_Viewer, so that the Preview_Screen does not confirm that a profile exists.
7. THE Viewer_Resolver SHALL treat the Acting_Profile's own id and the ids of the other Managed_Profiles as not eligible, because no Relationship_View of the Acting_Profile names them.
8. IF the App sends a Circle id to the server, THEN THE App SHALL validate it with the shared Zod `uuidSchema` and SHALL accept it only when it is a Circle owned by the Acting_Profile, and otherwise SHALL ignore it and show the Viewer_Picker without a Circle choice.
9. IF the Relationship_Views cannot be read, THEN THE Preview_Screen SHALL show the translated generic error from the Error_Map and SHALL not call the View_As_Function.
10. THE Viewer_Resolver SHALL be a pure function with no database, network or React dependency, and SHALL return the resolved Viewer_Kind with the viewer's display name and handle for a connection or follower.
11. THE App SHALL not rely on the Database alone for criteria 2 to 7: the View_As_Function accepts any uuid as `p_simulated_viewer`.

### Requirement 7: The picker on a phone

**User Story:** As a person on a mid range Android phone, I want the picker to be easy to use at 360 px, so that I can switch viewers with my thumb.

#### Acceptance Criteria

1. THE Viewer_Picker SHALL fit a viewport 360 px wide with no horizontal scrolling.
2. THE Viewer_Picker SHALL give every control a touch target of at least 44 px.
3. THE Viewer_Picker SHALL use native controls (for example a `select`, radio inputs or links) where one fits.
4. THE Viewer_Picker SHALL group its options under a translated label that assistive technology reads, and SHALL mark the currently chosen Simulated_Viewer both visually and with an attribute that assistive technology reads.
5. THE Viewer_Picker SHALL show a visible focus ring in brand blue and SHALL meet WCAG AA contrast in light and dark mode.
6. THE Viewer_Picker SHALL change the Simulated_Viewer by navigation to the Preview_Route with a new `viewer` value, and SHALL write no data when any user changes the Simulated_Viewer.

### Area 3: The preview

### Requirement 8: One call to view_as

**User Story:** As Dominic, I want the preview to ask the database one question and show the answer, so that visibility is never decided twice.

#### Acceptance Criteria

1. THE Preview_Screen SHALL obtain the rows of the Owner's page only by calling `public.view_as(p_owner_profile_id, p_simulated_viewer)` through the Server_Client, once for each render.
2. THE App SHALL pass the Acting_Profile id as `p_owner_profile_id` and the id of the resolved Simulated_Viewer, or null for the Stranger_Viewer, as `p_simulated_viewer`.
3. THE code of the Preview_Screen SHALL not call `can_view`, `page_items` or `story_label`, and SHALL not select from `content_items`, `vouches`, `item_circles` or `story_views`.
4. THE Preview_Screen SHALL render exactly the View_As_Rows returned: it SHALL not drop, add, change or reorder any row, apart from the grouping of Requirement 9.
5. THE App SHALL contain no visibility rule in TypeScript for the Preview_Screen; the View_As_Function and `private.can_view` decide every row.
6. WHEN a Section_Renderer shows the author or subject of a vouch, THE App SHALL read the display name only from the Public_Profile_Fields of `public.profiles` for the ids that appear in the returned rows (decision g).
7. THE App SHALL read the Preview_Header fields from the Public_Profile_Fields and SHALL not read them from the View_As_Rows.
8. IF the display name of a vouch author or subject is missing or cannot be read, THEN THE Section_Renderer SHALL show a placeholder or blank name and SHALL still render the row.

### Requirement 9: Grouping rows into sections

**User Story:** As a page owner, I want the preview laid out in the same sections as my page, so that I can compare it with the real page.

#### Acceptance Criteria

1. THE Row_Grouper SHALL group the View_As_Rows by `section` and SHALL keep the order in which the View_As_Function returned the rows inside each group.
2. THE Preview_Screen SHALL show the groups in the order `content`, `top8`, `received`, which is the order in which the View_As_Function returns them.
3. THE Preview_Screen SHALL show a translated heading for each of the three Sections, whether or not the Section has rows.
4. IF a View_As_Row has a `section` value other than `content`, `top8` or `received`, THEN THE Row_Grouper SHALL place the row in a trailing group, in returned order, rendered by the Generic_Card, so that the Preview_Screen still renders every returned row.
5. THE Row_Grouper SHALL be a pure function with no database, network or React dependency, and SHALL return exactly as many rows as it receives.
6. THE Preview_Screen SHALL show no `audience` value for any row (Requirement 11.3).

### Requirement 10: The section renderer registry

**User Story:** As a developer of a later spec, I want to add one renderer for my content type and change nothing else, so that the preview and the real profile page grow together.

#### Acceptance Criteria

1. THE App SHALL provide the Section_Registry in `src/features/view-as/`, as a map from a key to a Section_Renderer, with keys for the content types `writing`, `gallery`, `status` and `story` and for the Sections `top8` and `received`.
2. THE Section_Registry SHALL provide a lookup function that takes a Section and a content type and returns the registered Section_Renderer, or the Generic_Card when none is registered.
3. THE App SHALL ship the Section_Registry in this spec with the Generic_Card as its only renderer, so that every row of the demo seed renders.
4. THE Section_Renderer type SHALL take plain props (the fields of one View_As_Row, a language and any resolved display names) and SHALL not fetch data, call a Server_Action, import a Supabase client or read the `audience` field.
5. WHEN a later spec adds a Section_Renderer, THE Section_Registry SHALL need one new entry and SHALL need no change to the Preview_Route, the Row_Grouper or the Viewer_Picker.
6. THE Section_Renderers SHALL not depend on the Preview_Screen, so that the real profile page can reuse them.
7. THE Generic_Card SHALL render every text value as plain text and SHALL render no storage path, signed URL, raw `details` JSON or HTML from a row.
8. THE Generic_Card SHALL show the translated name of the content type or Section, the `created_at` date, and a text excerpt chosen from the row (decision d).
9. WHEN a View_As_Row carries a Story_Label, THE Generic_Card SHALL show the label under Requirement 11.
10. THE Generic_Card SHALL meet criterion 7 under any excerpt field and any truncation rule, because the choice of excerpt field and truncation rule for each content type is deferred to the design and implementation.

### Requirement 11: Stories and labels

**User Story:** As a page owner, I want the preview to show a story with the label the viewer would see, so that I can check what the label says without ever seeing who else can see the story.

#### Acceptance Criteria

1. WHEN a View_As_Row has `story_label_kind` `member_label`, THE Preview_Screen SHALL show `story_label_text` as plain text.
2. WHEN a View_As_Row has `story_label_kind` `only_for_you` or `shared_with_you`, THE Preview_Screen SHALL show the translated "Only for you" or "Shared with you" from the String_Catalogue, because the Database returns the kind only (Spec 00 Requirement 13.14).
3. THE Preview_Screen SHALL show no audience label, because the View_As_Function returns `audience` only when the viewer is the Owner, and the Simulated_Viewer is never the Owner.
4. THE Preview_Screen SHALL show no Circle id, no Private_Name and no list of the Circles a story is shared to.
5. WHEN a story row has no `story_label_kind`, THE Preview_Screen SHALL show no label for it.
6. THE App SHALL apply no expiry rule of its own to a story; when the Database does not return an expired story to the Simulated_Viewer, the Preview_Screen shows nothing for it.
7. THE Story_Label text SHALL come only from `story_label_kind` and `story_label_text`, and THE App SHALL compute no label itself.

### Requirement 12: The preview header

**User Story:** As a page owner, I want the top of the preview to look like my page header, so that the preview feels like my page.

#### Acceptance Criteria

1. THE Preview_Header SHALL show the Owner's display name, handle, Initials_Avatar in the Owner's dot colour, "what I do" tags, bio, and for a Business_Profile its category and location, together with the Relationship_Counts, using the same fields and the same rules for empty values as the Public_Profile_Page (Spec 02 Requirement 1).
2. THE Preview_Header SHALL show the same values for every Simulated_Viewer, because these fields are public profile data that every Viewer can read.
3. THE App SHALL read the Preview_Header fields through the same queries as the Public_Profile_Page: `getPublicProfile` and `public.relationship_counts`.
4. THE Preview_Header SHALL show no Edit_Entry and no View_As_Entry as an active control.
5. THE Preview_Header SHALL show the Owner's name as plain text and SHALL not link it to any write path.
6. THE Preview_Header SHALL render the Relationship_Button only as an inert, disabled element under Requirement 14.3 to 14.6.

### Requirement 13: The preview banner

**User Story:** As a page owner, I want an unmistakable banner while I preview, so that I never confuse the preview with the real page or with what I can do.

#### Acceptance Criteria

1. THE Preview_Banner SHALL appear at the top of the Preview_Screen and SHALL stay visible while the Owner scrolls.
2. THE Preview_Banner SHALL show the translated text "Previewing as <who>" in English and Swahili, where `<who>` is the display name of a connection or follower, or the translated "a stranger" for the Stranger_Viewer.
3. THE App SHALL build the banner text with a pure function that takes the Simulated_Viewer and the Interface_Language, so that a unit test can check that the text names the right viewer.
4. THE Preview_Banner SHALL contain a control "Change viewer" that moves focus to or navigates to the Viewer_Picker.
5. THE Preview_Banner SHALL contain a control "Leave preview" that links to the Owner's Public_Profile_Page at `/<handle>`.
6. THE Preview_Banner SHALL be distinguishable from the real page by more than colour: it SHALL carry text, a border and an icon, and SHALL be exposed to assistive technology as a labelled region.
7. THE Preview_Banner SHALL not be dismissible while the Preview_Screen is open.
8. THE Preview_Banner SHALL show the display name of the Simulated_Viewer as plain text and SHALL show no Circle name, Member_Label or Circle membership of the Simulated_Viewer.
9. THE Preview_Banner SHALL show one short translated line that the screen is a preview and that its buttons are turned off.

### Requirement 14: The preview changes nothing

**User Story:** As a page owner, I want the preview to be read only, so that I can click around without changing anything or telling anyone.

#### Acceptance Criteria

1. THE Preview_Screen SHALL contain no control that writes data: no Connect, Follow, Accept, Decline, Withdraw, Remove, Edit, create, vouch or story action.
2. THE code of the Preview_Screen and its Section_Renderers SHALL import no Server_Action that writes data, including the actions in `src/features/relationships/actions.ts`, `src/features/circles/actions.ts`, `src/features/profiles/actions.ts` and `src/features/business/actions.ts`.
3. THE Preview_Header SHALL always render the Relationship_Button as a disabled, non interactive element, and SHALL not hide it (decision b).
4. WHEN the Owner changes the Simulated_Viewer, THE App SHALL navigate with a read only request and SHALL write no data.
5. THE Preview_Screen SHALL not link any row to a page that writes data.
6. THE Preview_Header SHALL show a short translated explanation next to the disabled Relationship_Button, and SHALL show the same disabled state, label and explanation for every Simulated_Viewer, whatever the Simulated_Viewer's relationship status with the Owner.
7. THE Preview_Header SHALL contain no active, clickable Relationship_Button, and an active Relationship_Button in the Preview_Header SHALL count as a violation of this requirement.

### Requirement 15: Empty, loading and error states

**User Story:** As a page owner, I want a clear message when the viewer sees nothing, and a calm message when something fails, so that a blank screen never looks like a bug.

#### Acceptance Criteria

1. WHEN a Section has no rows for the Simulated_Viewer, THE Preview_Screen SHALL show a translated line such as "This viewer sees nothing here yet" under that Section's heading.
2. WHEN the View_As_Function returns no rows at all, THE Preview_Screen SHALL show the Preview_Header, the Preview_Banner and the empty line under each Section, and SHALL not show an error.
3. THE Preview_Screen SHALL show no placeholder, count or hint for an item that the Simulated_Viewer cannot see, so that a private item and a missing item look the same.
4. WHILE the Preview_Screen loads, THE App SHALL show a translated loading state.
5. IF the View_As_Function or `public.my_relationships` returns an error, THEN THE Preview_Screen SHALL show a translated message chosen through the Error_Map, SHALL show no database text, and SHALL show no page rows.
6. IF the View_As_Function returns an error, THEN THE Preview_Screen SHALL keep the Preview_Banner and the Viewer_Picker visible so that the Owner can leave or try another viewer.
7. THE Preview_State_Function SHALL return one state for each Viewer_Kind (`stranger`, `connection`, `follower`), one for "no rows" and one for "error", and THE Preview_Screen SHALL render only from that state and the grouped rows.
8. IF both the View_As_Function and `public.my_relationships` return an error, THEN THE Error_Map SHALL yield the same generic translated message that it yields for either error alone, whichever call failed, and THE Preview_Screen SHALL show that message once.

### Area 4: Silence and leak rules

### Requirement 16: Never more than the simulated viewer could see

**User Story:** As a page owner, I want the preview to show exactly what the chosen person sees, so that I can trust what I check.

#### Acceptance Criteria

1. THE Preview_Screen SHALL show, for every Simulated_Viewer, only the View_As_Rows returned by the View_As_Function for that Simulated_Viewer (Spec 00 Property 6).
2. THE Preview_Screen SHALL add nothing of its own beyond the Preview_Banner, the Viewer_Picker and the Preview_Header.
3. THE Preview_Screen SHALL show no value that only the Owner can read, including `audience`, `hidden_by_subject` and the Private_Name of any Circle, in the part of the screen that shows the page as the Simulated_Viewer sees it.
4. THE App SHALL use no cached or earlier result for a new Simulated_Viewer: each render calls the View_As_Function again.
5. WHEN a Relationship or a Circle membership changes, THE next render of the Preview_Screen SHALL reflect it, because the Database reads current rows on each call.

### Requirement 17: Previewing leaves no trace

**User Story:** As a person who might be previewed, I want never to be told that someone previewed their page as me, so that circles stay silent.

#### Acceptance Criteria

1. WHEN the Owner opens the Preview_Screen or changes the Simulated_Viewer, THE App SHALL create no notification, no profile view record, no story view record and no search appearance record.
2. THE code of the Preview_Screen SHALL not call `record_profile_view`, and SHALL not insert into or update `notifications`, `profile_views`, `story_views` or `search_appearances`.
3. THE View_As_Function and the functions it calls (`private.page_items`, `private.can_view`, `private.story_label`) SHALL stay declared `stable`, which makes the Database reject any data change from inside them; the privacy review SHALL confirm this against the live function definitions.
4. THE Preview_Screen URL SHALL carry at most the `viewer` value, and SHALL carry no Circle id, Private_Name, Member_Label, display name or handle.
5. THE App SHALL send no analytics event for the Preview_Screen, because Pavio uses no third party analytics (`docs/LEGAL.md`).
6. IF an unexpected error occurs on the Preview_Screen, THEN THE App SHALL log the scope and the error code only, through `logDbError`, and SHALL log no viewer id, display name, Circle data or `error.message`.
7. THE Preview_Screen SHALL tell nobody except the Owner anything about the preview, and SHALL send no email.

### Requirement 18: A private route that is never cached or indexed

**User Story:** As Dominic, I want the preview never to be stored by the browser, a shared cache or the service worker, so that what the Owner previews stays on the Owner's screen.

#### Acceptance Criteria

1. THE App SHALL send every response for the Preview_Route and any path under it, for a Signed_In_User, with `Cache-Control: private, no-store`, through `isAppRoute` in `src/proxy.ts`.
2. THE Service_Worker SHALL answer no request for the Preview_Route or a path under it from a cache, because the first segment is in the Network_Only_List.
3. THE `src/app/robots.ts` file SHALL disallow the Preview_Route, and THE `src/app/sitemap.ts` file SHALL list no Preview_Route.
4. THE Preview_Screen SHALL not appear in the allow list of any crawler rule.
5. THE Unit_Suite SHALL show that `isAppRoute` accepts the Preview_Route and a sub path, that `isNetworkOnly` accepts them, and that `isAppRoute` rejects a near miss such as `/view-asx`.

### Area 5: English and Swahili

### Requirement 19: Translations

**User Story:** As a Kenyan user, I want the preview in English and Swahili, so that I can use it in my language.

#### Acceptance Criteria

1. THE App SHALL read every new interface string of this spec through `t()` with a flat quoted key present in both `en.ts` and `sw.ts`, including the View_As_Entry label, the Preview_Banner text, the Viewer_Picker labels and lines, the Section headings, the empty line, the loading text, the viewer notice and every new Error_Map key.
2. THE String_Catalogue SHALL keep identical key sets in `en.ts` and `sw.ts` after every change; the parity hook and the existing unit test check this.
3. THE Swahili strings SHALL be natural Swahili written for Kenyan readers, not word by word translations.
4. THE pull request SHALL list every new Swahili string with its key and English text for Dominic's review.
5. THE second native speaker check of `docs/LEGAL.md` SHALL remain open and SHALL cover the new strings.
6. THE Preview_Screen SHALL show text in the Owner's Interface_Language and SHALL not switch language for the Simulated_Viewer.
7. THE String_Catalogue SHALL hold the key `viewAs.error.notOwner` in both `en.ts` and `sw.ts`, and the Error_Map row of Requirement 3.6 SHALL return that same key. If the design uses another key, both conditions SHALL hold for that key.

### Area 6: Security baseline

### Requirement 20: Input, errors and secrets

**User Story:** As Dominic, I want the new screen to keep the security baseline of Specs 01 and 02, so that this spec adds a feature without adding risk.

#### Acceptance Criteria

1. THE App SHALL validate every input of the Preview_Screen with Zod on the server: the viewer id, the Circle id and any viewer type value.
2. THE App SHALL read the Preview_Screen's data in server components or Server_Actions, and SHALL not fetch in a client component what a server component can fetch.
3. THE App SHALL show users only String_Catalogue messages for errors, and SHALL show no database text.
4. THE Error_Map SHALL map `PT403` with message `view_as.not_owner` to `viewAs.error.notOwner`, and SHALL map any other error from the Preview_Screen's calls to `error.generic`.
5. THE App SHALL add no `NEXT_PUBLIC_` environment variable.
6. THE App SHALL use the Supabase secret key only in `src/lib/supabase/admin.ts` and `supabase/seed/`, and no file added by this spec SHALL import `admin.ts`.
7. THE App SHALL create every Supabase client of this spec from the user's session through `src/lib/supabase/server.ts`, so that RLS and `acts_as` apply.
8. THE Database SHALL decide every access in this spec; any check in the App is for routing, messages and input hygiene only.

### Requirement 21: Migrations

**User Story:** As Dominic, I want the database to move only when a real gap needs it, so that the shared hosted project stays in step with `main`.

#### Acceptance Criteria

1. THE developer SHALL add no migration for the Viewer_Picker, the Preview_Screen or the Section_Registry, on the stated fact that `view_as`, `page_items`, `my_relationships`, `circles` and `circle_members` already exist and are sufficient.
2. THE developer SHALL add no reserved handles migration for the Preview_Route (Requirement 2.6).
3. IF the developer finds a real gap in `view_as` or `page_items`, THEN THE developer SHALL describe the gap and the proposed migration to Dominic before applying anything, and SHALL add a pgTAP test with that migration.
4. IF a migration is applied, THEN THE developer SHALL follow the Migration_Workflow of `.kiro/steering/supabase.md`: `apply_migration`, `supabase migration fetch --yes`, advisors, type regeneration, and SHALL update `docs/DATABASE.md`.
5. WHEN all tasks are done, THE security advisor SHALL show the Advisor_Baseline and nothing new.
6. IF the tables and functions of criterion 1 prove not sufficient for the Viewer_Picker, the Preview_Screen or the Section_Registry, THEN criterion 1 is violated, and THE developer SHALL follow criterion 3.
7. THE developer SHALL add no pgTAP test while this spec adds no migration.

### Area 7: Tests and verification

### Requirement 22: Unit tests

**User Story:** As Dominic, I want the pure logic proven by tests that run in seconds, so that the preview stays correct as later specs add renderers.

#### Acceptance Criteria

1. THE Unit_Suite SHALL test the Viewer_Resolver for: a valid uuid of an accepted connection, a valid uuid of a follower of a Business_Profile, a valid uuid that is not an Eligible_Viewer, a uuid of a pending or declined connection, a malformed value, an empty string, an absent value, and the Acting_Profile's own id, and SHALL check that every case except the first two returns the Stranger_Viewer.
2. THE Unit_Suite SHALL test the Option_Builder for a Person_Profile with accepted, pending and declined connections and an outgoing follow, and for a Business_Profile with accepted connections, incoming followers and a pending request, including order, no duplicates and the stranger option.
3. THE Unit_Suite SHALL test the Option_Builder and the Viewer_Picker data for a Business_Profile with no followers and a Person_Profile with no connections.
4. THE Unit_Suite SHALL test the Row_Grouper for: rows of all three Sections, an empty list, an unknown Section, and the order inside each group, and SHALL check that the number of rows out equals the number of rows in.
5. THE Unit_Suite SHALL test the Section_Registry lookup for a registered key and for an unknown content type or Section that falls back to the Generic_Card.
6. THE Unit_Suite SHALL test the Preview_State_Function for every Viewer_Kind, for no rows and for an error.
7. THE Unit_Suite SHALL test the banner text function in English and Swahili for the Stranger_Viewer, a connection and a follower, and SHALL check that the text contains the viewer's display name and no Circle name.
8. THE Unit_Suite SHALL test that the Error_Map maps `PT403 view_as.not_owner` to `viewAs.error.notOwner` and an unknown error to `error.generic`.
9. THE Unit_Suite SHALL test the Story_Label display function for `member_label`, `only_for_you`, `shared_with_you` and no label, in both languages.
10. THE Unit_Suite SHALL include a source scan, in the style of `src/features/circles/silence.test.ts`, that checks the files under `src/features/view-as/` and the Preview_Route for the forbidden names of Requirements 8.3, 14.2 and 17.2 (`can_view`, `page_items`, `story_label`, `content_items`, `vouches`, `record_profile_view`, the write Server_Actions, `admin`) and for any import of the `src/features/circles/` code that holds a Private_Name outside the Viewer_Picker module, and the scan SHALL fail the test on any forbidden name or forbidden import match, with no warn only mode.
11. THE Unit_Suite SHALL keep the pure logic of this spec free of React, so that each of criteria 1 to 7 runs without rendering a component.
12. THE Unit_Suite SHALL show that the String_Catalogue key sets are identical and that the new keys exist in both files.

### Requirement 23: End to end tests

**User Story:** As Dominic, I want a browser check that the route is private, so that the gate and the caching rules cannot slip.

#### Acceptance Criteria

1. THE E2E_Suite SHALL check that a Signed_Out_Visitor who requests the Preview_Route, the Preview_Route with a `viewer` value, and a sub path under it, ends at `/sign-in` with `next` equal to the exact requested path and query.
2. THE Unit_Suite SHALL check, through `isAppRoute` and `proxy`, that the Preview_Route and a sub path are app routes that receive `Cache-Control: private, no-store`, because a signed out request for an app route is a redirect, and the redirect response does not carry that header today (Spec 02 added the same unit test).
3. WHERE a seeded demo login can be used without exposing a secret, THE E2E_Suite SHALL cover a signed in flow: open `/amina`, press View as, choose a stranger and then a connection, and check the Preview_Banner text and the `Cache-Control: private, no-store` header on the Preview_Route response.
4. IF no seeded demo login can be used without exposing a secret, THEN THE developer SHALL skip the signed in end to end test and record the reason in `DEVLOG.md` and the pull request, as in Spec 02 Requirement 20.17.
5. THE E2E_Suite SHALL run at 360 px and 1440 px, as the existing Playwright projects do.

### Requirement 24: Database and property tests

**User Story:** As Dominic, I want the privacy proofs that already exist to be run once, and no new slow tests added, so that the work stays fast and the proof stays honest.

#### Acceptance Criteria

1. THE developer SHALL add no property test in this spec.
2. WHEN all tasks are done and before the pull request is opened, THE developer SHALL run the existing file `tests/property/view-as.property.test.ts` once, which proves Spec 00 Property 6.
3. THE developer SHALL run no other Property_Suite file unless a policy or a function changes.
4. IF `view-as.property.test.ts` times out, THEN THE developer SHALL run that file alone again and SHALL record the clean result in the pull request.
5. IF `view-as.property.test.ts` fails, THEN THE developer SHALL fix the cause, never weaken the test, and run the file again before the pull request is opened.
6. THE developer SHALL add no pgTAP test, because this spec adds no migration (Requirement 21), and SHALL run no pgTAP file for this spec unless a function changes.
7. IF a real gap is found later and a migration becomes necessary, THEN THE developer SHALL tell Dominic first (Requirement 21.3) and SHALL add a pgTAP test with that migration.

### Requirement 25: Checks before the pull request

**User Story:** As Dominic, I want every standard check to pass, so that the branch is mergeable.

#### Acceptance Criteria

1. WHEN all tasks are done, THE developer SHALL run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e` and the security and performance advisors, and all SHALL pass.
2. THE security advisor SHALL show the Advisor_Baseline, and any other warning SHALL count as a finding to fix.
3. THE developer SHALL leave no test data in the hosted Database.
4. THE checks of criterion 1 SHALL be required to pass once all tasks are done and before the pull request is opened, not at every intermediate moment; each intermediate commit SHALL still build and type check, as `git.md` requires.

### Area 8: Demo data, documents, reviews and delivery

### Requirement 26: Demo data and Dominic's steps

**User Story:** As Dominic, I want to review the preview by eye with real demo data, and to be asked before anything touches the hosted database.

#### Acceptance Criteria

1. THE developer SHALL use the existing demo cast in `supabase/seed/cast.ts` and SHALL not change `supabase/seed/` unless the cast lacks data the preview review needs.
2. THE existing cast already holds the data for the preview review: Amina has accepted connections with Brian, Zawadi and Wanjiru; her circle "family" holds Wanjiru with the Member_Label "Fam" and her circle "close friends" holds Zawadi with no label; her content has a connections status, a connections gallery photo, a public writing item and a story shared to "family"; Brian's circle "the cabal" holds Amina and Zawadi; and Kahawa Corner has followers Amina, Zawadi and Otieno, a circle "suppliers" with Shamba Fresh Supplies, and a story shared to all followers.
3. IF the design needs demo accounts or data that the cast does not hold, THEN THE developer SHALL list the exact accounts and data to Dominic as numbered steps and SHALL stop and ask before touching `supabase/seed/`.
4. THE developer SHALL run no seed against the hosted project without Dominic's approval.
5. IF a signed in review needs a login as a demo person, THEN THE developer SHALL stop at that step and list for Dominic, as numbered steps, how he signs in as Amina, because the seeded emails (`amina@demo.pavio.world`) end in a domain that cannot receive a magic link, and no login can be made without the secret key outside `supabase/seed/`.
6. THE developer SHALL never invent, print or log a credential.
7. IF a step needs Dominic's accounts or decisions, THEN THE developer SHALL stop at the first such step, before any later step.

### Requirement 27: Documents

**User Story:** As Dominic, I want the docs to describe the new screen, so that a fresh session can pick up where this spec ends.

#### Acceptance Criteria

1. THE developer SHALL update `PROGRESS.md` and `DEVLOG.md` after each task.
2. THE developer SHALL update `docs/ARCHITECTURE.md` (the route, the feature folder and the Section_Registry as a place later specs plug into) and `docs/SECURITY.md` (the route, its caching, the viewer validation and the no trace rule).
3. THE developer SHALL update `docs/DATABASE.md` only if a migration is added, and `AGENTS.md` only if a command or the advisor baseline changes.
4. THE developer SHALL write `docs/decisions/011-view-as-route-and-section-registry.md`, with the route shape, the viewer validation, the Section_Registry and how later specs add a renderer, and SHALL write each other meaningful choice as its own numbered decision record file (`012-...`, `013-...`), never appended to 011.
5. THE developer SHALL add the Preview_Route to the route list of `docs/ARCHITECTURE.md` and SHALL note in `docs/SECURITY.md` that the Preview_Route needs an entry in the App_Route_List, the Network_Only_List and the `robots.ts` disallow list.

### Requirement 28: Reviews and pull request

**User Story:** As Dominic, I want the work reviewed and delivered as one readable pull request, so that I can merge it with confidence.

#### Acceptance Criteria

1. THE developer SHALL work only on the branch `spec/03-view-as`, which exists and is checked out, and SHALL commit nothing to `main`.
2. WHEN all tasks are done, THE developer SHALL run the privacy-reviewer, the security-reviewer and the design-reviewer, and SHALL fix every Critical and High finding.
3. THE privacy review SHALL check explicitly: what the preview can reveal, the ownership check, the Simulated_Viewer validation, that previewing creates no record, that no Private_Name or Circle id reaches the preview, and that the Section_Registry and Generic_Card render no storage path.
4. THE security review SHALL cover the new route, the query parameter, the server code, the caching headers and the Error_Map row.
5. THE design review SHALL cover the Viewer_Picker, the Preview_Banner and the preview for each Viewer_Kind, an empty preview, the loading state and the error state, in light and dark mode, at 360 px and 1440 px.
6. THE developer SHALL commit in atomic Conventional Commits staged by path, as in `git.md`, push after each task, open the pull request with the headings of `git.md` and the list of new Swahili strings, and stop for Dominic to merge.
7. THE developer SHALL run no reviewer after each task, only once when all tasks are done, apart from the re-runs of criterion 8.
8. WHEN a fix is made for a Critical or High finding, THE developer SHALL re-run all three reviewers (privacy, security and design) and SHALL repeat the fix and re-run until all three return a clean pass with no open Critical or High finding.

## Decisions

Dominic settled the seven open questions. The criteria above state the chosen behaviour.

- **(a) Route.** `/view-as?viewer=<uuid>`, always acting as the current Acting_Profile. The handle-format check (`^[a-z][a-z0-9_]{2,29}$`) is a fixed test, applied once, that decides whether a route word needs reserving. A segment that does not match it, like `view-as`, never needs a reserved handle, and the Route_Coverage_Test is unaffected by later route name changes. See Requirements 2.6, 2.7, 21.2.
- **(b) Relationship button in the preview header.** Disable. The Relationship_Button is always rendered inert, never hidden, with a short translated explanation, whatever the Simulated_Viewer's relationship status. An active Relationship_Button in the Preview_Header is a violation. See Requirements 12.6, 14.3 to 14.7.
- **(c) Circle member picker.** One flat list of Eligible_Viewers with a Circle_Filter, not grouped by Circle. See Requirements 5.1, 5.8, 5.9.
- **(d) Generic fallback card.** Shows the content type, the date and a text excerpt, and never raw `details` or storage paths. The excerpt field and truncation rule for each content type are left to the design and implementation. See Requirements 10.7, 10.8, 10.10.
- **(e) Picker with no one to offer.** Only "A stranger", plus a distinct translated line stating that the Owner has no eligible viewers to preview as yet, separate from the line of Requirement 4.9. See Requirements 4.10, 4.12.
- **(f) Remembering the last viewer.** The preview does not remember it. Each visit starts on "A stranger". See Requirement 4.13.
- **(g) Names of vouch authors and subjects.** The vouch renderer reads display names from the public columns of `profiles`. A missing or unreadable name renders as a placeholder or blank, and the row still shows. See Requirements 8.6, 8.8.

## Conflicts found between documents

1. **A hyphenated route needs no reserved handle.** The brief says any new top level route must be a reserved handle. The Route_Coverage_Test checks only names that match `^[a-z][a-z0-9_]{2,29}$`, and Spec 01 decision OQ-11 says hyphenated routes need none. `/view-as` therefore needs no migration (Requirement 2.6 and 2.7, decision a).
2. **"The same ownership rule as the edit entry" is narrower than "owner or a managed profile".** The Edit_Entry shows only when the Acting_Profile id equals the Page_Profile id. A managed profile that is not the Acting_Profile shows no edit link, and gets no View_As_Entry (Requirement 1.2).
3. **There is no named ownership helper.** The Edit_Entry condition is written inline in `src/app/(public)/[handle]/page.tsx` (`ctx.acting.profileId === profile.id`). The design decides whether to extract it.
4. **A signed out request for the Preview_Route is a redirect without `Cache-Control: private, no-store`.** `src/proxy.ts` returns the redirect before it sets that header, and copies only the cache headers that Supabase set. The brief's smoke test, "the route and its sub paths carry `private, no-store`", can therefore be proven by a unit test on `isAppRoute` and `proxy`, as Spec 02 did, and by a browser test only for a signed in response (Requirement 23.2 and 23.3).
5. **`view_as` does not call `record_profile_view`.** Confirmed from the migration: `view_as` calls `acts_as` and `private.page_items`, which call `private.can_view` and `private.story_label`, and all are `stable`. In `src/` nothing calls `record_profile_view` yet, not even the Public_Profile_Page. A later spec that records views must keep the call out of the Preview_Screen (Requirement 17).
6. **The View_As_Function is callable by `authenticated` only.** A signed out call fails with a permission error, not `PT403`. The Preview_Route is behind the signed in gate, so this is not reachable, and the Error_Map maps any other error to `error.generic`.
7. **Rows carry ids, not names, for vouches** (decision g), and `details` holds storage paths for gallery and story items, which the Generic_Card must not render (Requirement 10.7).
8. **"A signed in person with no relationship sees what a signed out visitor sees" is true with one exception.** The vouch subject can always see a vouch about them (Spec 00 Requirement 20.3), even after the connection that allowed the vouch has ended. The one translated line of Requirement 4.9 therefore talks about people who are "not connected to you", and the exception is correct in the preview because the preview shows the Database's answer.
9. **The header shows counts and country.** The brief lists name, handle, dot colour, tags, bio, category and city. The Public_Profile_Page also shows the Relationship_Counts and the country, so the Preview_Header matches the real page (Requirement 12.1).
10. **`docs/ARCHITECTURE.md` says every top level route needs a reserved word.** That is true only for names that match the handle format. Update the sentence in Requirement 27.
