# Requirements Document

## Introduction

A Vouch is one profile telling the world, in a few words, that it trusts another. Each author can feature up to eight of the vouches they wrote: that is their Top 8, shown on the author's own page (the MySpace "my 8 people"). The subject's page shows the vouches they received as Endorsements, and the subject can hide a received vouch from their own page. Featured public vouches lift a profile in search (Search_Trust).

The Database side is finished (Spec 00): the `vouches` table, its guards, `create_vouch`, `set_top8`, `my_received_vouches`, `set_item_audience`, `item_audience`, `page_items` and the `vouch_received` notification trigger. Specs 01 to 04 built the app shell, acting as, profile pages, relationships, circles, view as and search. Spec 05 builds the screens and server code around the Spec 00 functions, and the first two real sections of the profile page (`top8` and `received`). It adds no visibility logic in TypeScript and no ranking.

This spec builds no notifications screen (the `vouch_received` notice is created by the Database and shown in Spec 07), no writing, gallery, status or stories, no AI features and no property based tests. It adds exactly two migrations, both approved by Dominic: the reserved handle `vouches`, and a revoke of the select privilege on `vouches.updated_at` (a confirmed leak of the hidden flag, Fact 9). Any other migration needs Dominic's agreement first.

Done means: as Amina I open Brian's page, press Vouch, write a few words, choose who can see it and send it. I open my vouches screen, feature Brian in my Top 8, move him to the top and swap someone out. My page shows my Top 8 to the people allowed to see each vouch. Brian's page shows the vouch as an Endorsement, and Brian can hide it without Amina ever being told. A stranger sees only public vouches. Searching for Brian ranks him higher once public vouches feature him. The type check, tests, and the privacy, security and design reviews pass.

Sources of truth, in order: `.kiro/steering/product.md` and `privacy.md`, the other steering files, `AGENTS.md`, `docs/`, the Spec 00 Requirement 14 and decisions NQ-1, NQ-2, NQ-4 and OQ-7, the migrations in `supabase/migrations/`, and the Spec 01 to 04 requirements and design. The authoritative brief is `docs/kiro-prompts/05-vouches-top8.md`. Application facts come from `main` after Spec 04 (pull request #7, merged). The branch `spec/05-vouches-top8` exists and is checked out; the brief is untracked.

The requirements below are 34, grouped in 9 areas. Thirteen questions were raised while reading and Dominic accepted the recommended default of every one; they are listed with their answers in "Resolved questions". A criterion that depends on one names it, for example "(resolved question 3)".

## Facts verified in the repository

These facts come from reading the migrations and code. The design starts from them.

1. **Column grants on `vouches`.** `anon` and `authenticated` may select only `id, author_profile_id, subject_profile_id, body, top8_position, created_at, updated_at` (the column list grant at lines 518 and 519 of the migration; the Updated_At_Migration removes `updated_at` from it, Fact 9). `audience` and `hidden_by_subject` are not granted for select (migration `20261126002318`). An author reads the audience of an own vouch through `item_audience(p_item_id)`, which returns the audience and circle ids (never names) only to the author. A subject reads `hidden_by_subject` only through `my_received_vouches(p_subject)`, which returns `vouch_id, author_profile_id, body, hidden_by_subject, created_at` and no audience.
2. **Write paths.** Create: `create_vouch(p_author, p_subject, p_body, p_audience default 'public', p_circle_ids)`. Edit text: a direct `update` of `body` (author only, guarded by `vouches_guard_update`). Change audience and circles: `set_item_audience(p_item_id, p_audience, p_circle_ids)`. Delete: a direct `delete` (author only). Hide and show: a direct `update` of `hidden_by_subject` (subject only). Top 8: `set_top8(p_author, p_vouch_ids)` (whole ordered list, at most 8, no duplicates, author's own vouches only).
3. **Error codes the vouch paths can raise** (SQLSTATE and message): `PT403 acting.not_allowed`, `PT403 vouch.author_only`, `PT403 vouch.subject_only`, `PT422 vouch.self`, `vouch.managed_page`, `vouch.business_to_person`, `vouch.not_eligible`, `vouch.immutable`, `vouch.top8_full`, `vouch.top8_duplicate`, `vouch.top8_not_author`, `PT422 content.circles_required`, `PT422 audience.circle_not_owned`, `PT404 content.not_found`, `23505 vouches_author_subject_key`, `23505 vouches_top8_uq`, `23514 vouches_body_length`, `23514 vouches_audience_allowed`. The Error_Map today maps only `acting.not_allowed` among these, to a relationship message.
4. **`page_items(p_owner, p_viewer)`** returns rows with `section` `content`, `top8` or `received`, and no names, handles or colours. A `top8` row carries `audience` only when the viewer is the owner. A `received` row never carries `audience`. Hidden vouches are left out of `received` and stay in `top8` (Spec 00 Requirement 14.19, 14.20). An untrusted viewer id is replaced by null inside the function.
5. **Search_Trust** counts featured vouches with audience `public`, hidden or not (NQ-2, NQ-4). `search_directory` already returns `search_trust`. Decision 016 keeps it out of the result card until vouches exist.
6. **Section_Registry** (`src/features/view-as/registry.ts`) has an empty `RENDERERS`. `RendererProps` is `{ row, lang, authorName, subjectName }`, so a renderer gets no handle and no dot colour. Decision 011 says a later spec adds optional fields additively. `SectionList` prints a heading and a translated empty line for every section (Spec 03 Requirement 15.1), and `getDisplayNames` returns display names only, so the handle and dot colour of a card need one shared helper (the Card_Profile_Helper, Requirements 11.7 and 13.2).
7. **`features/circles` silence rule.** `src/features/circles/silence.test.ts` fails if `src/app/(public)`, `src/features/profiles` or `src/features/relationships` import `features/circles`. A form that lists the author's circles therefore cannot live on the public profile page.
8. **Proxy today.** `proxy.ts` sends `Cache-Control: private, no-store` for `(app)` routes, `/search`, and a profile path only when the request has session claims. A signed out profile response carries no marker. The Service_Worker handles every navigation as NetworkOnly, so no page is stored, but only listed prefixes are named in `network-only.ts`.
9. **`vouches.updated_at` leaks the hidden flag (confirmed finding, severity High for the silence promise).** The live Database shows: (a) `anon` and `authenticated` hold column select on `vouches.updated_at`; (b) the trigger `vouches_set_updated_at` is an unconditional BEFORE UPDATE trigger calling `private.set_updated_at()`, so any update moves `updated_at`, including a hide by the subject and a Top 8 change; (c) a probe inside a transaction that rolled back (a DO block that toggled `hidden_by_subject` on one vouch and then raised an exception) moved `updated_at` from 2026-12-02 08:00:10 to 09:57:55, and a follow up read confirmed that no vouch row was touched. An author who selects `updated_at` of an own vouch can therefore detect a hide. Dominic approved a migration that revokes select on that column from `anon` and `authenticated` (Requirement 18); the trigger keeps maintaining the column internally. A search found no use of `vouches.updated_at` in `src/` or `supabase/tests/`; the developer re-checks before applying. `content_items.updated_at` is also selectable, but `content_items` has no hidden flag, so it is out of scope here.
10. **`vouch_received` notification.** `private.vouches_after_insert` calls `private.notify(subject, 'vouch_received', author, vouch_id, null)`. `data` holds only the actor handle, display name and type. It holds no vouch text, audience or circle (Requirement 24 verifies this against the live Database).
11. **Reserved handles.** `vouches` is not reserved. The table holds 33 words. `01_schema.test.sql` pins the exact set, and `17_terms_acceptances.test.sql` has one check per added word (plan 30).
12. **Seed.** `supabase/seed/cast.ts` already holds vouches: Brian and Zawadi feature Amina publicly (Top 8 position 1 each), Amina features Brian (`connections`), Amina vouches for Zawadi in a circle (`circles`, not featured), Brian vouches for Zawadi (`public`, not featured), and more. Whether any is hidden by the subject must be checked in the file before Requirement 32 is final.

## Glossary

- **App**: the Next.js application under `src/`.
- **Database**: the hosted Supabase Postgres project `pavio`.
- **Signed_Out_Visitor**, **Signed_In_User**, **Onboarded_User**, **Acting_Profile**, **Acting_As_Helper**, **Managed_Profile**: as in Spec 03. The Acting_As_Helper is `getActingContext()` in `src/features/acting-as/helper.ts`. It returns null for a Signed_Out_Visitor and for a Signed_In_User who is not onboarded.
- **Server_Client**: `createClient()` in `src/lib/supabase/server.ts`, a session client (role `anon` when signed out).
- **Person_Profile**, **Business_Profile**, **Public_Profile_Fields**: as in Spec 03 (`PUBLIC_PROFILE_COLUMNS` in `src/lib/supabase/columns.ts`).
- **Public_Profile_Page**: the page at `/[handle]` in the `(public)` route group. **Page_Profile**: the profile whose page is open. **Relationship_Button**, **Relationship_View**: as in Spec 02 and 03.
- **Vouch**: a row of `public.vouches`: author, subject, text of 1 to 500 characters, audience (`public`, `connections` or `circles`), optional Top_8_Position, `hidden_by_subject`, timestamps.
- **Vouch_Author**, **Vouch_Subject**: the profile that wrote a Vouch and the profile it is about.
- **Written_Vouch**: a Vouch whose Vouch_Author is the Acting_Profile. **Received_Vouch**: a Vouch whose Vouch_Subject is the Acting_Profile.
- **Featured_Vouch**: a Written_Vouch with a Top_8_Position. **Top_8**: the Vouch_Author's Featured_Vouches in Top_8_Position order, at most 8. **Top_8_Position**: an integer 1 to 8, unique per Vouch_Author.
- **Hidden_Vouch**: a Vouch with `hidden_by_subject` true. It is left out of the Vouch_Subject's Endorsements only.
- **Endorsement**: a Received_Vouch shown on the Vouch_Subject's page.
- **Search_Trust**: the number of distinct Vouch_Authors who feature a public Vouch about the profile, hidden or not (Spec 00 Requirement 14.22).
- **Vouch_Button**: the control on the Public_Profile_Page next to the Relationship_Button that leads to writing or editing a Vouch. **Vouch_Button_Function**: the one pure function `decideVouchButton` that returns its state (Requirement 1).
- **Vouch_State**: one of `none`, `sign_in`, `vouch`, `edit`.
- **Vouch_Form**: the form for writing or editing a Vouch. **Vouch_Form_Route**: its `(app)` route (resolved question 2).
- **Vouches_Screen**: the `(app)` route `/vouches`, with the Written_Tab and the Received_Tab.
- **Vouch_Schema**: the Zod schemas in one shared schema file under `src/features/vouches/`, imported by both the Vouch_Form and the Vouch_Actions, for the text, audience, circle ids, vouch ids and the ordered Top_8 list.
- **Vouch_Actions**: the Server_Actions in `src/features/vouches/actions.ts`. It is the only module that writes the `vouches` table.
- **Vouch_Queries**: the one module `src/features/vouches/queries.ts` that reads Vouches for the Vouches_Screen and the Vouch_Button. It is the only module that reads the `vouches` table for the screens and the button. Together, the Vouch_Queries (reads) and the Vouch_Actions (writes) are the only files under `src/features/vouches/` and `src/app/` that name the `vouches` table.
- **Top8_Logic**: the pure functions that feature, unfeature, move up, move down and swap Featured_Vouches in an ordered id list.
- **Item_Audience_Function**: `public.item_audience(p_item_id)`. **Top8_Function**: `public.set_top8`. **Received_Function**: `public.my_received_vouches`. **Page_Items_Function**: `public.page_items(p_owner, p_viewer)`.
- **Page_Row**: one row returned by the Page_Items_Function. It has the shape of `ViewAsRow` (`src/features/view-as/types.ts`).
- **Section**: the `section` value of a Page_Row: `content`, `top8` or `received`.
- **Section_Registry**, **Section_Renderer**, **Generic_Card**: as in Spec 03 and decision 011.
- **Section_List**: the one component `SectionList` (`src/features/view-as/section-list.tsx`) that turns grouped Page_Rows into sections through the Section_Registry. Spec 05 uses it on the Public_Profile_Page and in the Preview_Screen.
- **Preview_Screen**: `/view-as` (Spec 03).
- **Top8_Card**: the Section_Renderer for a `top8` row. **Endorsement_Card**: the Section_Renderer for a `received` row. **Card_Profile_Fields**: `id`, `handle`, `display_name` and `dot_colour` of a card's author or subject, read from the Public_Profile_Fields.
- **Owner_Prompt**: the one line shown to the page owner on their own page when the Top_8 is empty (Requirement 14).
- **Error_Map**: `mapDbError` in `src/lib/supabase/errors.ts`. **logDbError**: the logger in the same file that records a scope and an error code only.
- **String_Catalogue**: `src/config/strings/en.ts` and `src/config/strings/sw.ts`, read through `t()`. **Interface_Language**: `en` or `sw`.
- **Proxy**: `src/proxy.ts`. **App_Route_List**: `APP_ROUTES` in `src/proxy.ts`. **Network_Only_List**: `NETWORK_ONLY_PREFIXES` in `src/lib/pwa/network-only.ts`. **Service_Worker**: the Serwist worker. **Robots_File**: `src/app/robots.ts`.
- **Reserved_Handles**: the rows of `public.reserved_handles`, 33 today. **Route_Coverage_Test**: `src/lib/supabase/reserved-handles.test.ts`.
- **Advisor_Baseline**: the security advisor output of exactly 6 `anon` function warnings, 28 `authenticated` function warnings and the leaked password protection warning.
- **Reserved_Handle_Migration**: the migration that adds the reserved handle `vouches`. **Updated_At_Migration**: the migration that revokes select on `public.vouches.updated_at` from `anon` and `authenticated`. Both are described in Requirement 18.
- **Updated_At_Test**: the pgTAP file for the Updated_At_Migration, numbered with the next free number in `supabase/tests/` (21 today), that proves the Updated_At_Migration (Requirement 18).
- **Card_Profile_Helper**: the one shared function that reads the Card_Profile_Fields for a list of profile ids in one query on the Public_Profile_Fields. The Public_Profile_Page and the Preview_Screen both use it.
- **Unit_Suite**, **E2E_Suite**, **pgTAP_Suite**, **Property_Suite**: the Vitest unit project (`npm test`), Playwright (`npm run test:e2e`), `supabase/tests/` and `tests/property/`.
- **Silence_Test**: the source scan test `src/features/vouches/silence.test.ts`, in the style of Spec 02, 03 and 04.
- **Dominic_Steps**: the steps only Dominic can do (Requirement 32).

## Requirements

### Area 1: Writing a vouch

### Requirement 1: One function decides the Vouch_Button

**User Story:** As a Signed_In_User, I want the Vouch button to appear only where I may vouch, so that I never press a button that the Database will refuse.

#### Acceptance Criteria

1. THE App SHALL decide the Vouch_State in one pure function, `decideVouchButton(viewer, page, relationship, existingVouchId)`, in `src/features/vouches/button-state.ts`, with no Supabase, Next.js or React import, and no component SHALL decide eligibility itself.
2. THE Vouch_Button_Function SHALL evaluate these rows top to bottom, and the first match wins:

| # | Viewer | Page | Relationship or vouch | Vouch_State |
|---|---|---|---|---|
| 1 | signed out | any | any | `sign_in` |
| 2 | signed in, not onboarded | any | any | `none` |
| 3 | onboarded, managed ids contain the page id (this covers the Acting_Profile itself) | any | any | `none` |
| 4 | onboarded, acting business | person | any | `none` |
| 5 | onboarded | any | the Acting_Profile has a Vouch about the page | `edit` |
| 6 | onboarded, acting person | person | accepted connection | `vouch` |
| 7 | onboarded, acting business | business | accepted connection | `vouch` |
| 8 | onboarded, acting person | business | outgoing follow | `vouch` |
| 9 | onboarded | any | anything else | `none` |

3. WHEN the Vouch_State is `none`, THE Public_Profile_Page SHALL render no Vouch_Button and no placeholder for it.
4. WHEN the Vouch_State is `sign_in`, THE Public_Profile_Page SHALL render a "Sign in to vouch" link to `/sign-in?next=/<handle>` that returns the visitor to the page after sign in.
5. WHEN the Vouch_State is `vouch`, THE Public_Profile_Page SHALL render a Vouch_Button next to the Relationship_Button that leads to the Vouch_Form_Route for the Page_Profile.
6. WHEN the Vouch_State is `edit`, THE Public_Profile_Page SHALL render an "Edit your vouch" Vouch_Button that leads to the Vouch_Form_Route in edit mode for that Vouch.
7. THE App SHALL read whether the Acting_Profile already has a Vouch about the Page_Profile through the Vouch_Queries, scoped to the Acting_Profile as author, and only for an Onboarded_User.
8. THE Vouch_Button SHALL have a touch target of at least 44 px and SHALL be reachable by keyboard with a visible focus ring.
9. THE Vouch_Button component and its file SHALL import nothing from `features/circles`, so that the Spec 02 circle silence test keeps passing.

### Requirement 2: The vouch form

**User Story:** As an Onboarded_User, I want to write a few words and choose who can see them, so that I control what my vouch shows and to whom.

#### Acceptance Criteria

1. THE App SHALL serve the Vouch_Form at an `(app)` route under `/vouches` that takes the Page_Profile handle in create mode and the Vouch id in edit mode (resolved question 2).
2. WHEN a Signed_Out_Visitor opens the Vouch_Form_Route, THE Proxy SHALL redirect to `/sign-in?next=<path and query>`.
3. THE Vouch_Form SHALL show the name and handle of the Vouch_Subject, a multi line text control, a character counter, and a Send button (create mode) or a Save button (edit mode) with a touch target of at least 44 px.
4. THE Vouch_Form SHALL offer three audiences as native radio buttons: public, connections and chosen circles, with public selected by default in create mode (decision NQ-2).
5. THE Vouch_Form SHALL show one short translated line that a public vouch which the author features also helps the person in search.
6. WHEN the author chooses "chosen circles", THE Vouch_Form SHALL list the Acting_Profile's own circles by their private names (as returned by `listCircles`) as checkboxes, and SHALL show a translated line with a link to `/circles` if the Acting_Profile has none.
7. THE Vouch_Form SHALL show circle names to the Vouch_Author only, and no screen, URL, notification or data returned to any other profile SHALL name or identify a circle that a Vouch was shared to.
8. WHEN the Vouch_Form route is opened for a handle that does not exist, THE App SHALL answer not found, the same as a missing profile page.
9. WHEN the Vouch_State for the Page_Profile is not `vouch` in create mode or not `edit` in edit mode, THE Vouch_Form_Route SHALL redirect to the Page_Profile page without an error message.
10. WHEN the Vouch_Form is submitted successfully, THE App SHALL return the author to the Page_Profile page with a translated confirmation.
11. THE Vouch_Form SHALL show no horizontal scrolling at a viewport width of 360 px and at every wider width.

### Requirement 3: Creating a vouch

**User Story:** As an Onboarded_User, I want my vouch saved as the profile I am acting as, so that a vouch is always from the right page.

#### Acceptance Criteria

1. WHEN the Vouch_Form is submitted in create mode, THE Vouch_Actions SHALL validate the input with the Vouch_Schema, take the author from the Acting_As_Helper, and call `create_vouch` once through the Server_Client with the author, subject, text, audience and circle ids.
2. THE Vouch_Actions SHALL never read the author id from the form, a URL or a cookie value other than through the Acting_As_Helper.
3. THE Vouch_Schema SHALL require the subject to be a uuid and SHALL pass `circle_ids` only when the audience is `circles`.
4. IF the Database returns an error, THEN THE Vouch_Actions SHALL map it through the Error_Map to a translated message and SHALL show no database text.
5. THE Error_Map SHALL gain a row, mapped to a translated key, for each vouch code of Fact 3 that the App can reach: `vouch.self`, `vouch.managed_page`, `vouch.business_to_person` and `vouch.not_eligible` (a message that the vouch is not allowed for this page), `vouches_author_subject_key` (a message that a vouch already exists, with a link to edit it), `vouches_body_length` (the text length message), `content.circles_required` (choose at least one circle), `audience.circle_not_owned` and `content.not_found` (the item is no longer available), `vouch.author_only` and `vouch.subject_only` (not allowed), `vouch.top8_full` (the Top 8 is full), `vouch.top8_duplicate`, `vouch.top8_not_author` and `vouches_top8_uq` (the Top 8 changed, reload).
6. THE Error_Map SHALL take a scope argument (a relationship scope or a vouch scope), so that WHEN a vouch path receives `acting.not_allowed`, THE Error_Map SHALL return a translated message that is correct for a vouch, and WHEN a relationship path receives `acting.not_allowed`, THE Error_Map SHALL return the same message as today, with every existing relationship call unchanged in behaviour.
7. THE App SHALL revalidate the pages that show the new Vouch after a successful write.
8. IF the Database accepts the Vouch, THEN THE App SHALL send no message to the Vouch_Subject itself, because the Database creates the `vouch_received` notification (Requirement 24).

### Requirement 4: Editing and deleting a vouch

**User Story:** As a Vouch_Author, I want to change or remove a vouch I wrote, so that it says what I mean today. As a Vouch_Subject, I want no power to change it, only to hide it.

#### Acceptance Criteria

1. WHEN the Vouch_Author saves an edited text, THE Vouch_Actions SHALL update only `body` of that Vouch, through the Server_Client, and SHALL leave the Top_8_Position unchanged (resolved question 3).
2. WHEN the Vouch_Author saves an edited audience or circle selection, THE Vouch_Actions SHALL call `set_item_audience` once with the audience and the full list of circle ids.
3. WHEN only one of the text and the audience changed, THE Vouch_Actions SHALL send only that change.
4. IF any change of a save that holds more than one change (the text first, then the audience) fails, THEN THE Vouch_Actions SHALL stop, return the mapped error, reload the Vouch from the Database, and SHALL never attempt a later change.
5. WHEN the Vouch_Author deletes a Vouch, THE Vouch_Actions SHALL ask for confirmation in a native dialog, then delete the row through the Server_Client (resolved question 6).
6. IF a delete or an update affects no row, THEN THE Vouch_Actions SHALL return a translated "no longer available" message.
7. THE App SHALL show a Vouch_Subject no control to edit or delete a Received_Vouch, and SHALL show the Vouch_Subject the hide control only (Requirement 9).
8. THE App SHALL send no notification and no message to the Vouch_Subject when a Vouch is edited, deleted or changed in audience.

### Area 2: The Top 8

### Requirement 5: The vouches screen, written tab

**User Story:** As an Onboarded_User, I want one screen listing the vouches I wrote and which are featured, so that I can manage my Top 8.

#### Acceptance Criteria

1. THE App SHALL serve the Vouches_Screen at `/vouches` in the `(app)` route group, acting as the Acting_Profile from the Acting_As_Helper.
2. THE Vouches_Screen SHALL have a Written_Tab and a Received_Tab, as native links or a native control that works without JavaScript, with the Written_Tab as the default.
3. THE Written_Tab SHALL list every Written_Vouch with the Vouch_Subject's name and handle, the vouch text, whether it is featured and its position, and a control to edit it (Requirement 4).
4. THE Written_Tab SHALL list Featured_Vouches first in Top_8_Position order, then the others newest first.
5. THE Vouch_Queries SHALL read the Written_Vouches from the `vouches` table with only the granted columns, filtered to the Acting_Profile as author, and SHALL read the Vouch_Subject names and handles from the Public_Profile_Fields.
6. THE Vouch_Queries SHALL read the audience of a Written_Vouch only through the Item_Audience_Function, and SHALL never select the `audience` column of the table and never call the Page_Items_Function.
7. THE Vouches_Screen SHALL show a translated empty state with a link to `/connections` when the Acting_Profile has written no Vouch, and a translated loading state, and a translated error state with a retry link.
8. THE Vouches_Screen SHALL show no horizontal scrolling at a viewport width of 360 px and at every wider width, and every control SHALL have a touch target of at least 44 px.

### Requirement 6: Featuring, reordering and swapping

**User Story:** As a Vouch_Author, I want to feature, unfeature, reorder and swap vouches with simple buttons, so that I can set my Top 8 on a phone.

#### Acceptance Criteria

1. THE Top8_Logic SHALL provide pure functions to feature a Vouch (append), unfeature a Vouch, move a Featured_Vouch up, move a Featured_Vouch down, and swap one Featured_Vouch for another Vouch (the incoming Vouch takes the outgoing Vouch's position), each returning a new ordered id list or a typed refusal, with no Supabase, Next.js or React import.
2. IF featuring a Vouch would give the list nine ids, THEN THE Top8_Logic SHALL refuse with the typed refusal `full`, and THE Vouches_Screen SHALL show a translated "your Top 8 is full" message in the page, not an error page.
3. IF a Vouch id is already in the list when it is featured, or an id appears twice in an input list, THEN THE Top8_Logic SHALL refuse with the typed refusal `duplicate`.
4. IF a Featured_Vouch is moved up from the first position or down from the last, THEN THE Top8_Logic SHALL return the list unchanged.
5. WHEN any Top 8 change is saved, THE Vouch_Actions SHALL call the Top8_Function once with the Acting_Profile and the full ordered list of vouch ids, so that a swap or a reorder is one transaction and the Database enforces the limit of 8 and the unique positions.
6. THE Vouches_Screen SHALL offer Feature, Unfeature, Move up and Move down as native buttons, and SHALL use no drag and drop.
7. THE Move up button of the first Featured_Vouch and the Move down button of the last SHALL be disabled, and every button SHALL have an accessible name that includes the Vouch_Subject's name.
8. THE Vouches_Screen SHALL offer a swap as "Replace in my Top 8" on a non featured Written_Vouch when the Top_8 is full, which asks which Featured_Vouch it replaces.
9. THE Vouch_Schema SHALL accept an ordered Top_8 list only with at most 8 unique uuids.
10. WHEN a Top 8 save finishes, whether it succeeded or failed, THE App SHALL reload the list from the Database.
11. IF the Database refuses a Top 8 write, THEN THE App SHALL show the mapped message.

### Requirement 7: The limit and the search note

**User Story:** As a Vouch_Author, I want to see how full my Top 8 is and which featured vouches help in search, so that I understand what featuring does.

#### Acceptance Criteria

1. THE Written_Tab SHALL show "N of 8 featured" with N counted from the Featured_Vouches, and the text SHALL read correctly in English and Swahili.
2. WHEN a Featured_Vouch has an audience other than `public`, THE Written_Tab SHALL show on that Featured_Vouch only a short translated note that the vouch still shows to the people who can see it, but only public featured vouches count toward search ranking, and SHALL show no such note on a Featured_Vouch whose audience is `public` or on a vouch that is not featured.
3. THE Top_8 order SHALL be the order of the Top_8_Position values from the Database, and THE App SHALL not depend on positions being contiguous after a delete (resolved question 6).
4. THE App SHALL show the note of criterion 2 to the Vouch_Author only.

### Area 3: Received vouches and hiding

### Requirement 8: The received tab

**User Story:** As a Vouch_Subject, I want to see every vouch about me, so that I know what people said and can choose what shows on my page.

#### Acceptance Criteria

1. THE Received_Tab SHALL list every Received_Vouch of the Acting_Profile, newest first, including Hidden_Vouches, through the Received_Function called with the Acting_Profile.
2. THE Received_Tab SHALL show for each Received_Vouch the Vouch_Author's name and handle (from the Public_Profile_Fields), the text, the date, and whether it is currently hidden from the page.
3. THE Received_Tab SHALL show every Received_Vouch whatever audience the Vouch_Author chose, and SHALL never show the audience or any circle, and the view model of the Received_Tab SHALL have no field that could hold either.
4. THE Received_Tab SHALL show a translated empty state when the Acting_Profile has no Received_Vouch.
5. THE Received_Tab SHALL give a Received_Vouch no edit, delete or feature control.
6. WHERE the Acting_Profile is a Business_Profile, THE Received_Tab SHALL show only the vouches about the business itself, and no vouch about the people who manage it; the vouches about a manager are shown only while that manager is the Acting_Profile.

### Requirement 9: Hiding and showing again

**User Story:** As a Vouch_Subject, I want to hide a received vouch from my page and show it again, so that my page shows what I want without deleting what someone wrote.

#### Acceptance Criteria

1. THE Received_Tab SHALL show "Hide from my page" on a Received_Vouch that is not hidden, and "Show again" on a Hidden_Vouch.
2. WHEN the Vouch_Subject presses either control, THE Vouch_Actions SHALL update only `hidden_by_subject` of that Vouch, through the Server_Client, after validating the vouch id as a uuid and confirming the Acting_Profile through the Acting_As_Helper.
3. THE Vouch_Actions SHALL change nothing else, so that hiding SHALL not delete, edit or unfeature the Vouch and SHALL not change Search_Trust (decision NQ-4).
4. IF the update affects no row, THEN THE Vouch_Actions SHALL return a translated "no longer available" message.
5. THE App SHALL create no notification and send no message to the Vouch_Author when a Vouch is hidden or shown.
6. THE Received_Tab SHALL state in one translated line that hiding removes the vouch from the person's own page only, and that the author is not told.
7. THE App SHALL show the hide and show controls only to the Vouch_Subject, in the Received_Tab, and in no other place and to no other profile.

### Requirement 10: The hidden flag stays silent

**User Story:** As a Vouch_Author, I do not want to be able to find out that a subject hid my vouch, so that vouching stays safe for the subject.

#### Acceptance Criteria

1. THE App SHALL read `hidden_by_subject` only through the Received_Function for the Vouch_Subject, and no query, select list, view model or prop for any other profile SHALL contain it.
2. THE Written_Tab, the Top8_Card and every data object the Vouch_Author can receive SHALL carry no field derived from `hidden_by_subject`.
3. THE App SHALL not select or show `updated_at` of a Vouch, and SHALL not show an "edited" label or a "last changed" time on any vouch, as defence in depth, because once the Updated_At_Migration is applied the Database refuses a select of that column (Fact 9, Requirements 18 and 25).
4. WHILE a Vouch is a Hidden_Vouch, THE Public_Profile_Page of the Vouch_Author SHALL keep showing it in the Top_8 to every viewer allowed to see it, because the Database lists the Top_8 whether or not the Vouch is hidden (Spec 00 Requirement 14.19).
5. THE App SHALL accept as a known limit, decided by Dominic, that the Hidden_Vouch is absent from the Vouch_Subject's Endorsements for every viewer, including the Vouch_Author, and SHALL add no other signal of the hidden flag (resolved question 12).
6. THE developer SHALL record this known limit in decision `docs/decisions/017-...md` (what the Database does, who can notice it, why it is accepted and what removing it would need), and SHALL list it in `docs/SECURITY.md` among the silence rules (Requirement 33).

### Area 4: Showing vouches on the profile page

### Requirement 11: The profile page reads one list for one viewer

**User Story:** As a visitor, I want the page to show what the owner's circles and relationships allow me to see, so that one page shows a different face to different people.

#### Acceptance Criteria

1. THE Public_Profile_Page SHALL call the Page_Items_Function once per render, with the Page_Profile id as owner and the viewer id as described in criterion 2, through the Server_Client.
2. THE App SHALL choose the viewer on the server: the Acting_Profile id from the Acting_As_Helper for an Onboarded_User, and null for a Signed_Out_Visitor and for a Signed_In_User who is not onboarded, and SHALL never read it from a query parameter, a header, a cookie value other than through the Acting_As_Helper, or the client.
3. THE Public_Profile_Page SHALL not call `can_view`, SHALL not call `story_label`, and SHALL not query `vouches` or `content_items` directly to list items.
4. THE Public_Profile_Page SHALL render exactly the `top8` and `received` rows the Page_Items_Function returned, with no row added, dropped, reordered or edited by the App, and SHALL show no count, hint or placeholder for rows the Database did not return.
5. THE Public_Profile_Page SHALL render no `content` row in this spec, because the content types it holds have no Section_Renderer yet (resolved question 13).
6. THE Public_Profile_Page SHALL show the Top_8 section before the Endorsements section.
7. THE App SHALL read the Card_Profile_Fields of every author and subject in the returned rows through the Card_Profile_Helper, in one query on the Public_Profile_Fields, and SHALL treat a failed or incomplete read as a blank name with the row still shown.
8. IF the Page_Items_Function returns an error, THEN THE Public_Profile_Page SHALL show the profile header and the existing error handling, and SHALL show no vouch section and no database text.
9. WHEN the handle does not exist, THE Public_Profile_Page SHALL answer not found exactly as today, and a missing handle and a hidden or unavailable profile SHALL look the same to a visitor, with the same 404, the same response shape and the same headers.

### Requirement 12: The two renderers

**User Story:** As a visitor, I want each Top 8 and endorsement to show who it is about or from, so that I can follow a link to that page.

#### Acceptance Criteria

1. THE App SHALL register a Section_Renderer for `top8` and one for `received` in the Section_Registry, and SHALL register nothing for `writing`, `gallery`, `status` or `story`.
2. THE Top8_Card SHALL show the Vouch_Subject's initials on their dot colour, their name, their handle, a short excerpt of the vouch text and a link to `/<handle>`.
3. THE Endorsement_Card SHALL show the Vouch_Author's name and handle, the full vouch text and a link to `/<handle>`.
4. THE Top8_Card and the Endorsement_Card SHALL be pure display components that take plain props and fetch nothing, use no Supabase client, Server_Action or `audience` field, and import nothing from `features/circles`.
5. THE App SHALL extend `RendererProps` additively with optional Card_Profile_Fields for the author and the subject (decision 011), so that the Generic_Card and any other renderer keep working unchanged.
6. THE Top8_Card and the Endorsement_Card SHALL be built from view models produced by pure functions that the Unit_Suite tests (Requirement 27).
7. THE cards SHALL render the vouch text as text, with line breaks kept and long words wrapped, and SHALL never turn the text into links or markup.
8. WHEN a name or handle is missing, THE card SHALL show a translated placeholder name, still link only when a handle is known, and still render the text.
9. THE Top8_Card and the Endorsement_Card SHALL meet WCAG AA contrast in light and dark mode, and any link SHALL have a touch target of at least 44 px.

### Requirement 13: One Section_List for the page and the preview

**User Story:** As Dominic, I want the preview and the real page to share one component, so that they cannot drift apart.

#### Acceptance Criteria

1. THE Public_Profile_Page and the Preview_Screen SHALL both render sections through the same `SectionList` component and the same Section_Registry (resolved question 8).
2. THE Preview_Screen SHALL show the new `top8` and `received` renderers with no change to its route, `view_as` call or Spec 03 behaviour, other than the renderers now being registered and the Preview_Screen loading the Card_Profile_Fields (handle and dot colour) of every author and subject through the same Card_Profile_Helper as the Public_Profile_Page (Requirement 11.7), so that its cards show a handle and a colour. THE Preview_Screen SHALL also apply the cap of Requirement 14.7 through the same shared constant, which changes one Spec 03 behaviour (the preview collapsed nothing before).
3. WHERE the two screens differ, THE differences SHALL be explicit props of the Section_List (which sections to show, whether an empty section shows its translated empty line, and the section headings) and SHALL not be separate components (resolved questions 10 and 7).
4. THE Unit_Suite SHALL fail if the Public_Profile_Page and the Preview_Screen import different section list components.
5. THE Section_List SHALL keep showing the translated empty line under an empty section in the Preview_Screen (Spec 03 Requirement 15.1) and SHALL show no empty section frame on the Public_Profile_Page (Requirement 14).
6. THE Section_List and the two renderers SHALL not import a Server_Action, the admin client or the Relationship_Button, so that the preview stays read only by construction (decision 013).

### Requirement 14: Empty states and the owner prompt

**User Story:** As a page owner, I want a gentle nudge to build my Top 8, and as a stranger I want no empty frames, so that the page looks finished for everyone.

#### Acceptance Criteria

1. WHEN the Page_Items_Function returns no `top8` row for the viewer, THE Public_Profile_Page SHALL render no Top_8 section, heading or frame.
2. WHEN the Page_Items_Function returns no `received` row for the viewer, THE Public_Profile_Page SHALL render no Endorsements section, heading or frame.
3. WHEN the viewer is the Acting_Profile viewing their own Public_Profile_Page and the Page_Items_Function returns no `top8` row, THE Public_Profile_Page SHALL show the Owner_Prompt "Vouch for people you trust to build your Top 8" with a link to `/vouches`.
4. THE Public_Profile_Page SHALL show the Owner_Prompt to nobody except the owner viewing their own page, and SHALL show it in the Section_List position of the Top_8.
5. THE Public_Profile_Page SHALL give the Top_8 section the heading "Top 8" when the Page_Profile is a Person_Profile and "Trusted partners" when it is a Business_Profile, and SHALL show a Business_Profile owner a business version of the Owner_Prompt text, all read from the String_Catalogue with Swahili text listed for Dominic's review (resolved question 7).
6. WHEN the Top_8 holds fewer than eight Featured_Vouches the viewer may see, THE Top_8 section SHALL show only those cards as a plain list, with no empty slots, no count of hidden vouches and no placeholder (resolved question 4).
7. WHEN more than 6 Endorsements are returned, THE Endorsements section SHALL show the first 6 and put the rest behind a native `<details>` "Show all" control on the same page, with no new route and no JavaScript (resolved question 5). THE cap SHALL be one shared constant used by the Public_Profile_Page and the Preview_Screen, so the cap applies in the Preview_Screen too; this changes one Spec 03 behaviour (Requirement 13.2).
8. WHEN a Person_Profile that manages a Business_Profile views the business page while acting as the person, THE Public_Profile_Page SHALL show no Owner_Prompt, because the viewer is the Acting_Profile and not the owner of that page; this is accepted.

### Requirement 15: Caching

**User Story:** As Dominic, I want a page that depends on the viewer never to be stored where another viewer could get it.

#### Acceptance Criteria

1. THE Proxy SHALL send `Cache-Control: private, no-store` on every non prefetch response for a profile path, signed in or signed out (a change from today, Fact 8) (resolved question 9).
2. THE Proxy SHALL send the same header on every `/vouches` response, through the App_Route_List.
3. THE Service_Worker SHALL not store a Public_Profile_Page or a `/vouches` page in any cache, and `/vouches` SHALL be listed in the Network_Only_List.
4. THE developer SHALL verify and test that the Proxy matcher keeps its existing exclusions for prefetch requests and that a prefetch response for a profile path contains no vouch rows (Requirements 27.8 and 30.8).
5. THE developer SHALL state in `docs/SECURITY.md` and decision 017 what the profile page did before and what it does now.

### Requirement 16: Showing Search_Trust in search (resolved question 1)

**User Story:** As a searcher, I want to see when many people stand behind a result, so that I can pick a trustworthy person or business.

#### Acceptance Criteria

1. WHEN `search_trust` of a result is greater than 0, THE Result_Card of the search screen SHALL show one translated line, for example "Vouched for by 3 people".
2. THE App SHALL read the number only from the `search_trust` value the Search_Function already returns, through the existing Result_View_Model, and SHALL add no query, no ranking and no Database change.
3. THE App SHALL keep every other Result_Card behaviour of Spec 04 unchanged.
4. WHEN `search_trust` of a result is 0, THE Result_Card SHALL show no line and no placeholder for it.
5. THE developer SHALL update the Spec 04 Result_Card tests for the new line, and SHALL write a new decision record for it rather than editing decision 016.

### Area 5: Navigation and entry points

### Requirement 17: The Vouches link in the app shell

**User Story:** As an Onboarded_User, I want a Vouches link in the navigation, so that I can reach my vouches in one tap.

#### Acceptance Criteria

1. THE App_Shell SHALL show a "Vouches" link to `/vouches` next to Connections and Circles, with `aria-current="page"` on `/vouches` and any path under it.
2. THE link SHALL have a touch target of at least 44 px and SHALL come from the String_Catalogue.
3. THE App SHALL add no entry point to `/vouches` on the Public_Profile_Page other than the Vouch_Button and the Owner_Prompt.

### Requirement 18: The migrations

**User Story:** As Dominic, I want `vouches` to be impossible as a handle and the `updated_at` column of vouches closed to the app roles, so that no profile can take over the route and no author can detect a hidden vouch.

#### Acceptance Criteria

1. THE developer SHALL create the Reserved_Handle_Migration with `supabase migration new reserve_vouches_handle`, and it SHALL insert the word `vouches` into `public.reserved_handles` and nothing else.
2. THE developer SHALL create the Updated_At_Migration with `supabase migration new revoke_vouches_updated_at_select`, and it SHALL revoke select on `public.vouches.updated_at` from `anon` and `authenticated` and nothing else, in the form `revoke select (updated_at) on table public.vouches from anon, authenticated;`, after confirming that form against the column list grant in migration `20261126002318`.
3. THE Updated_At_Migration SHALL leave every other column privilege, the trigger `vouches_set_updated_at`, every policy, every guard and every function unchanged, and SHALL add no function.
4. BEFORE writing the Updated_At_Migration, THE developer SHALL search `src/`, `supabase/tests/`, `supabase/seed/` and `tests/` again for any select of `vouches.updated_at`, and IF one is found, THEN THE developer SHALL stop and tell Dominic.
5. WHEN the Updated_At_Migration file is written, THE developer SHALL describe it to Dominic in the chat (what it revokes, what it keeps, how it is tested, and how to roll it back with a new forward migration that grants select on the column again) and SHALL wait for his go-ahead before applying it.
6. THE developer SHALL apply each migration to `pavio` only, through the Supabase MCP `apply_migration` or `supabase db push --linked`, then run `supabase migration fetch --yes`, and SHALL never edit an applied migration.
7. THE developer SHALL update `supabase/tests/01_schema.test.sql` so that the exact set holds 34 words including `vouches`, and `supabase/tests/17_terms_acceptances.test.sql` so that it checks `vouches` as a rejected handle and its plan count rises by one, and SHALL check `03_handles_profiles.test.sql` for any pinned count.
8. THE developer SHALL add the Updated_At_Test, numbered with the next free number after reading `supabase/tests/` and checking that no two files share a number (21 today, because the last file is `20_circle_silence.test.sql`; the number is a note and not a requirement), and it SHALL check that:
   - `anon` and `authenticated` cannot select `vouches.updated_at` (using `has_column_privilege`);
   - the Vouch_Author cannot select `updated_at` of an own vouch through the API role;
   - the Vouch_Subject cannot select `updated_at` of a received vouch through the API role;
   - `anon` and `authenticated` can still select `id, author_profile_id, subject_profile_id, body, top8_position, created_at`;
   - the hide path still works (the Vouch_Subject updates `hidden_by_subject` as the subject);
   - the edit paths still work (the Vouch_Author updates `body`, and calls `set_item_audience` and `set_top8`);
   - the trigger still maintains the column (as the table owner, an update moves `updated_at`).
9. THE Updated_At_Test SHALL roll back and leave no data behind.
10. THE developer SHALL run the changed pgTAP files (in groups when the pooler circuit breaker trips) and the Route_Coverage_Test, and SHALL leave no data behind.
11. THE developer SHALL run the security and performance advisors after each migration, and the result SHALL equal the Advisor_Baseline, because neither migration adds a function.
12. THE developer SHALL regenerate `src/lib/supabase/types.ts` only if it differs, and the generated types are expected to have no diff, because a column privilege does not change generated types.
13. THE developer SHALL record that the Updated_At_Migration changes a column privilege and not a policy, guard or function, so that no property test file is required for it (Requirement 29).
14. IF the developer finds a real gap that needs any other migration, THEN THE developer SHALL stop and ask Dominic before writing or applying it, as in Requirement 26.
15. THE Updated_At_Migration SHALL count as already approved by Dominic, with the live check of Fact 9 done and confirmed, and THE developer SHALL still describe it to Dominic in the chat before applying it, as criterion 5 already requires.

### Requirement 19: Route gates

**User Story:** As Dominic, I want the new routes gated like the other signed in routes.

#### Acceptance Criteria

1. THE App SHALL add `/vouches` to the App_Route_List, so that a signed out request is redirected to `/sign-in?next=<path and query>` and the response is `private, no-store`.
2. THE App SHALL add `/vouches` to the Network_Only_List, with a unit test.
3. THE App SHALL add `/vouches$`, `/vouches?` (the query form, as Spec 04 did for `/search?`) and `/vouches/` to the Robots_File `disallow` list, and SHALL not use a bare `/vouches`, because a prefix match would also block handles that start with `vouches` (as Spec 04 found for `/search`), and SHALL update `src/app/robots.test.ts`.
4. THE App SHALL not list `/vouches` in the sitemap and SHALL set `noindex` and a static title with no name on every `/vouches` page.
5. THE Route_Coverage_Test SHALL pass, and one assertion SHALL show that `vouches` is among the routes it found.

### Area 6: English and Swahili

### Requirement 20: Strings

**User Story:** As a Swahili reader, I want the whole vouch experience in natural Swahili.

#### Acceptance Criteria

1. THE App SHALL read every new visible string, accessible name, error message, empty state, loading text, note and section heading from the String_Catalogue through `t()`, with identical keys in `en.ts` and `sw.ts`, and the key parity hook and unit test SHALL pass.
2. THE Swahili strings SHALL be natural Swahili for Kenyan readers, not word by word translations.
3. THE vouch text itself is user content, SHALL be shown exactly as written, and SHALL never be translated.
4. THE developer SHALL list every new Swahili string in the pull request and in the `DEVLOG.md` scratch section, so that Dominic can review them.
5. THE second native Swahili speaker check in `docs/LEGAL.md` SHALL remain open and SHALL be noted as still required before launch.
6. THE App SHALL write no string literal for visible copy outside the String_Catalogue.

### Area 7: Security and privacy baseline

### Requirement 21: Validation at the edge

**User Story:** As Dominic, I want every input checked on the server, so that the Database never meets an unchecked value.

#### Acceptance Criteria

1. THE Vouch_Schema SHALL trim the vouch text, normalise `\r\n` to `\n`, strip control characters other than the newline, and then require 1 to 500 code points, counted the same way as Postgres `char_length`.
2. THE Vouch_Schema SHALL accept the audience values `public`, `connections` and `circles` only, and SHALL require at least one circle id when the audience is `circles` and none otherwise.
3. THE Vouch_Schema SHALL require every circle id, vouch id and subject id to be a uuid, the circle id list to hold no duplicates, and the Top_8 list to hold at most 8 unique uuids.
4. THE Vouch_Actions SHALL be Server_Actions that parse every input with the Vouch_Schema before any Database call, and SHALL return a typed result and a generic translated message for a parse failure.
5. THE Vouch_Actions SHALL show users only translated messages and SHALL never show a database message, constraint name, id or stack trace.
6. THE Vouch_Form SHALL run the same Zod text rules as the Vouch_Actions, imported from the one shared Vouch_Schema file, so that the character counter and the server agree.

### Requirement 22: Text, logging and secrets

**User Story:** As Dominic, I want vouch text treated as untrusted public content and never leaked through logs.

#### Acceptance Criteria

1. THE App SHALL render vouch text as text, and SHALL use `dangerouslySetInnerHTML` nowhere in `src/features/vouches/`, `src/features/view-as/` or the new routes, and the `react/no-danger` lint rule SHALL pass.
2. THE App SHALL never write the vouch text, a vouch id of a non public vouch, a circle id, a handle or a name to a log, and SHALL log only a scope and an error code through `logDbError`.
3. THE App SHALL add no `NEXT_PUBLIC_` variable.
4. THE App SHALL not import `src/lib/supabase/admin.ts` from any file under `src/features/vouches/`, the new routes or the changed profile page.
5. THE `docs/LEGAL.md` abuse and reporting gap SHALL be noted as applying to vouch text, and THE App SHALL not try to solve it here.
6. THE App SHALL not put vouch text in a URL, a page title, a meta tag or an alert message beyond the visible page body.

### Requirement 23: Acting as on every write

**User Story:** As Dominic, I want every write to check the profile being acted as.

#### Acceptance Criteria

1. THE Vouch_Actions SHALL take the Acting_Profile from the Acting_As_Helper for every write, and SHALL pass it to `create_vouch`, `set_top8` and the author filter of every update.
2. THE Vouch_Actions SHALL never use `auth.uid()` or a user id alone to decide who writes.
3. THE Vouch_Actions SHALL rely on the Database guards for the rules of Requirement 1 and SHALL add no copy of them in TypeScript beyond choosing which button to show.
4. IF a Signed_Out_Visitor or a user who is not onboarded calls a Vouch_Action, THEN THE Vouch_Action SHALL return the generic translated message and SHALL make no Database call.

### Requirement 24: What the vouch_received notification holds

**User Story:** As Dominic, I want proof that the notification the Database creates for a vouch reveals nothing it should not.

#### Acceptance Criteria

1. THE developer SHALL read the live definitions of `private.vouches_after_insert`, `private.notify` and the `notifications` policies and grants, and SHALL check that a `vouch_received` row holds only the recipient, type, actor, the vouch id as `reference_id`, and `data` with the actor handle, display name and type.
2. THE developer SHALL check, on real rows and without any condition, that a `vouch_received` row holds no vouch text, no audience and no circle id, name or link: the developer SHALL create one vouch of each audience (`public`, `connections` and `circles`) inside a transaction that rolls back, SHALL inspect the resulting `vouch_received` rows, and SHALL leave no data behind.
3. THE developer SHALL check that the notification is created for a `circles` audience Vouch and that the recipient, who is the Vouch_Subject, is always allowed to see that Vouch (decision NQ-1), so that the notice reveals nothing the recipient could not read.
4. THE developer SHALL report the findings in `docs/reviews/05-privacy-review.md` and in the pull request.
5. THE developer SHALL add no migration to change the notification without asking Dominic first.

### Requirement 25: Column exposure: the updated_at finding and the column checks

**User Story:** As Dominic, I want the confirmed `updated_at` leak recorded and closed, and the other granted columns of `vouches` checked, so that the hidden flag and the audience stay silent.

#### Acceptance Criteria

1. THE developer SHALL record in `docs/reviews/05-privacy-review.md` and in the pull request the confirmed finding of Fact 9 with its evidence: the live column privileges, the unconditional trigger, and the rolled back probe in which `updated_at` moved from 2026-12-02 08:00:10 to 09:57:55, with severity High for the silence promise.
2. THE developer SHALL close the finding with the Updated_At_Migration of Requirement 18, which Dominic has already approved after the live check of Fact 9 was done and confirmed, and SHALL record in the same review that the finding is fixed and which test proves it.
3. THE App SHALL neither select nor show `updated_at` of a Vouch, as defence in depth (Requirement 10.3).
4. THE developer SHALL check against the live Database, inside a transaction that rolls back, that the Vouch_Author cannot select `audience` or `hidden_by_subject`, that the Vouch_Subject cannot select `audience`, `hidden_by_subject` or the circle links of a Vouch, and that after the Updated_At_Migration neither can select `updated_at`.
5. THE developer SHALL note in the privacy review that `content_items.updated_at` is also selectable and that `content_items` has no hidden flag, so it is out of scope here.
6. THE developer SHALL list the Hidden_Vouch absence from the Endorsements as a known limit in the same review (Requirement 10.5).

### Requirement 26: No other migration without asking

**User Story:** As Dominic, I want the Database untouched except where agreed.

#### Acceptance Criteria

1. THE developer SHALL add exactly two migrations in this spec, the Reserved_Handle_Migration and the Updated_At_Migration of Requirement 18 (already approved by Dominic, Requirement 18.15), and SHALL ask Dominic before writing or applying any other migration, with a pgTAP test for it.
2. IF reading the audience of each Written_Vouch needs more calls than a screen can reasonably make, THEN THE developer SHALL report it as a gap and ask Dominic before proposing a batch function.
3. IF a policy, guard or function change seems necessary, THEN THE developer SHALL raise it with Dominic instead of making it, and SHALL not run or write property tests for it in this spec (Requirement 29).
4. THE developer SHALL never run `supabase db reset --linked`, with no exception, because it resets the hosted `pavio` project, and SHALL never drop or truncate tables, delete data on a hosted project or touch `pavio-prod`.

### Area 8: Verification

### Requirement 27: Unit tests

**User Story:** As Dominic, I want the logic proven by tests that need no database.

#### Acceptance Criteria

1. THE Unit_Suite SHALL test the Vouch_Button_Function with one example for every row of the table in Requirement 1.2, including the cases that must show no button (signed in but not onboarded, a managed page, a business to a person, no relationship, a pending connection) and the case of an existing Vouch.
2. THE Unit_Suite SHALL test the Vouch_Schema for: text of 0, 1, 500 and 501 code points, an emoji counted as one, whitespace only text, control characters stripped, newlines kept, each audience, `circles` with no circle id, `public` with circle ids, a non uuid id, duplicate circle ids, and a Top_8 list of 0, 8, 9 and a duplicate id.
3. THE Unit_Suite SHALL test the Top8_Logic for: feature, unfeature, move up, move down, the first and last position, the ninth refused, a duplicate id refused, a swap, and the unchanged input list.
4. THE Unit_Suite SHALL test that every Vouch error code of Fact 3 that the Error_Map is meant to handle maps to a translated key that exists in both catalogues, that an unknown code maps to the generic message, and that `acting.not_allowed` maps to the vouch message under the vouch scope and to the unchanged relationship message under the relationship scope (Requirement 3.6).
5. THE Unit_Suite SHALL test the view models of the Top8_Card and the Endorsement_Card for a full name, a missing name, a missing handle, a long text, a text with line breaks, a text that looks like a link or markup, and every dot colour.
6. THE Unit_Suite SHALL test the Section_Registry lookup for the `top8` and `received` keys and the Generic_Card fallback for the content keys.
7. THE Unit_Suite SHALL test that the Public_Profile_Page and the Preview_Screen use the same Section_List component.
8. THE Unit_Suite SHALL test the Proxy rules for a signed out profile path, a signed in profile path and `/vouches`, the Proxy matcher exclusions for prefetch requests (Requirement 15.4), the Network_Only_List entry, and the Robots_File entries.
9. THE pure logic of this spec SHALL import no React, Next.js or Supabase module, and each test file SHALL sit next to the code it tests.

### Requirement 28: Silence test

**User Story:** As Dominic, I want a source scan that fails when someone breaks a privacy rule in the vouch code.

#### Acceptance Criteria

1. THE Silence_Test SHALL scan the non test source files under `src/features/vouches/`, the new `(app)` routes under `/vouches`, and the changed profile page.
2. THE Silence_Test SHALL fail on any select of `audience`, `hidden_by_subject` or `updated_at` from the `vouches` table, except the `hidden_by_subject` returned by the Received_Function and the update of that column by the Vouch_Subject. The `updated_at` rule stays as defence in depth, because after the Updated_At_Migration the Database refuses such a select.
3. THE Silence_Test SHALL fail on any use of the `vouches` table name outside the Vouch_Queries and the Vouch_Actions, and on any read of the `vouches` or `content_items` table in a page, component or the Section_List.
4. THE Silence_Test SHALL fail on `can_view` or `story_label` in any scanned file, on a Page_Items_Function call anywhere except `src/features/profiles/page-rows.ts`, the profile page's one server module (the Preview_Screen calls `view_as`, not the Page_Items_Function, and the existing view as scan bans the word), and on an import of the admin client.
5. THE Silence_Test SHALL fail on `dangerouslySetInnerHTML`, on a `console` call that mentions a vouch text, body, audience, circle or `.message`, and on a `NEXT_PUBLIC_` variable.
6. THE Silence_Test SHALL fail if a scanned component under `src/features/vouches/` that the Public_Profile_Page imports also imports `features/circles`.
7. THE Silence_Test SHALL fail if the existing `src/features/view-as/silence.test.ts` rules are loosened to let the new renderers through, and the renderers SHALL pass those rules as they are.

### Requirement 29: Test layers that do not apply

**User Story:** As Dominic, I want the scope of testing stated, so that nobody runs the slow suite by habit.

#### Acceptance Criteria

1. THE developer SHALL write no property based test and SHALL run no file of the Property_Suite in this spec, whatever the brief says; property tests are out of scope on Dominic's instruction.
2. WHEN a migration is added, THE developer SHALL add or update a pgTAP test for it: for the Reserved_Handle_Migration, the changes to `01_schema.test.sql` and `17_terms_acceptances.test.sql`; for the Updated_At_Migration, the Updated_At_Test; and for any further migration Dominic approves (Requirement 26), its own pgTAP test. THE developer SHALL write no pgTAP test for a migration that is not added.
3. THE developer SHALL record the skipped property runs in `DEVLOG.md` and the pull request, with the reason.
4. THE developer SHALL not edit `docs/LEGAL.md` for this purpose, because the row "one clean run of every property file before launch, because specs 02 to 05 skipped them" is already in its "Before real users" table (commit "docs(kiro): add pre launch property test run to legal checklist").

### Requirement 30: Playwright smoke tests

**User Story:** As Dominic, I want a few end to end checks of the gates and the page.

#### Acceptance Criteria

1. THE E2E_Suite SHALL check that a signed out request for `/vouches` redirects to `/sign-in?next=%2Fvouches` and that the response carries `Cache-Control` with `private` and `no-store`.
2. THE E2E_Suite SHALL check that a signed out profile page carries `Cache-Control` with `private` and `no-store`.
3. WHERE the demo cast is present in the hosted Database, THE E2E_Suite SHALL check that a signed out visit to a profile with public featured vouches shows the Endorsements section and, on the author's page, the Top_8 section, and that a non public vouch is not shown; otherwise THE E2E_Suite SHALL skip that test and record the reason in `DEVLOG.md` and the pull request.
4. THE E2E_Suite SHALL check that after visiting `/vouches` and a profile page no Service_Worker cache holds either path.
5. THE E2E_Suite SHALL check that a missing handle and a hidden handle both answer the same as today (the same 404, response shape and headers), and, as a separate check, that a profile with no visible vouches renders no vouch section.
6. WHERE a seeded demo login can be used without exposing a secret, THE E2E_Suite SHALL cover a signed in flow; otherwise THE developer SHALL record the skip and its reason, as in Specs 02, 03 and 04.
7. THE E2E_Suite SHALL run at 360 px and 1440 px, and THE developer SHALL set `E2E_PORT` when port 3000 is busy.
8. THE E2E_Suite SHALL check that a prefetch request for a profile path returns a response with no vouch rows (Requirement 15.4).

### Requirement 31: Checks before the pull request

**User Story:** As Dominic, I want every standard check to pass.

#### Acceptance Criteria

1. WHEN all tasks are done, THE developer SHALL run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e` and the security and performance advisors, and all SHALL pass with the Advisor_Baseline unchanged (the two migrations add no function).
2. IF an advisor result differs from the Advisor_Baseline, THEN THE developer SHALL record it as a finding and fix it or ask Dominic.
3. THE developer SHALL leave no test data in the hosted Database, and each intermediate commit SHALL build and type check.
4. THE developer SHALL run the full checks of criterion 1 once at the end, and SHALL run only the focused test file of a task after that task.

### Area 9: Process

### Requirement 32: Dominic_Steps and demo data

**User Story:** As Dominic, I want to be asked before anything touches the hosted Database.

#### Acceptance Criteria

1. THE developer SHALL use the existing cast in `supabase/seed/cast.ts`, SHALL ask Dominic before changing `supabase/seed/`, and SHALL run no seed against the hosted project without his approval.
2. THE developer SHALL check the cast against the demo needs: Amina featuring two people, Brian hiding one received vouch, a `connections` vouch and a `circles` vouch, and SHALL list as numbered steps exactly what is missing, each step naming the cast file entry to add and the reason.
3. IF a signed in review needs a demo login, THEN THE developer SHALL stop and list the steps for Dominic, because the seeded emails cannot receive a magic link, and SHALL never invent, print or log a credential.
4. WHEN more than one Dominic_Step could block at the same review pass, THE developer SHALL surface them in this order: first the missing demo vouches, then the demo login question, and SHALL stop at the first step that needs Dominic before any later step.
5. THE developer SHALL put no secret in the steps and SHALL read values from `.env.local` only when a command needs them, without printing them.

### Requirement 33: Documents

**User Story:** As Dominic, I want the docs to describe the new screens so that a fresh session can continue.

#### Acceptance Criteria

1. THE developer SHALL update `PROGRESS.md` and `DEVLOG.md` after each task, and `AGENTS.md` only if a command changes.
2. THE developer SHALL update `docs/ARCHITECTURE.md` (the `/vouches` route, the `features/vouches` folder, the profile page now calling the Page_Items_Function, the two registered renderers, the shared Section_List), and `docs/SECURITY.md` (the new routes, the caching change of Requirement 15, the silence rules, the closed `vouches.updated_at` column, and the known limit that a Hidden_Vouch is absent from the subject's Endorsements for every viewer, including the author).
3. THE developer SHALL update `docs/DATABASE.md` for the new reserved word (`holds 34 words`) and for the `vouches` column grant, which no longer includes `updated_at`, and for any further migration only if one is added.
4. THE developer SHALL add to `docs/LEGAL.md` that vouch text is public user content and falls under the existing abuse and reporting gap.
5. THE developer SHALL write `docs/decisions/017-...md` and further numbered records for each meaningful choice (for example how the Vouch_Button decides, how the page lists sections and shares the Section_List, how a reorder becomes one `set_top8` call, how Search_Trust is shown, the closed `vouches.updated_at` column, and the known limit of Requirement 10.6).
6. THE developer SHALL record in `docs/future-features.md` any idea raised and not built (for example a subject declining a vouch, noted in decision NQ-4, and a batch audience read).
7. THE developer SHALL change the `AGENTS.md` "Never touch" line for `supabase db reset --linked` to drop "unless Dominic explicitly asks", so that it matches Requirement 26.4 (no exception).
8. THE developer SHALL fix a count such as "33 words" only in a sentence of a project document that states the current state, and SHALL never edit a finished spec file under `.kiro/specs/`.

### Requirement 34: Reviews and the pull request

**User Story:** As Dominic, I want the work reviewed and delivered as one readable pull request.

#### Acceptance Criteria

1. THE developer SHALL work only on `spec/05-vouches-top8`, SHALL commit nothing to `main`, and SHALL commit in atomic Conventional Commits staged by path, as in `git.md`.
2. THE developer SHALL commit the untracked brief `docs/kiro-prompts/05-vouches-top8.md` on its own as `docs(kiro): add spec 05 prompt`, as in Spec 04 decision (j).
3. WHEN all tasks are done, THE developer SHALL run the privacy-reviewer (what a vouch can reveal to the author, the subject and strangers, the hidden flag, the audience and circles, the notification content, the page cache), the security-reviewer (the new routes, the Server_Actions, the text rendering) and the design-reviewer.
4. THE design review SHALL cover screenshots of the Vouch_Form, the Vouches_Screen with featured and not featured vouches, a Top_8 section and an Endorsements section on a profile page, the empty state for the owner and for a stranger, and the Preview_Screen of the same page, in light and dark mode, at 360 px and 1440 px.
5. THE developer SHALL fix every Critical and High finding and re-run a reviewer as needed to confirm that none is open.
6. THE developer SHALL run no reviewer after each task, only once when all tasks are done; re-running a reviewer after fixes is permitted and not mandatory.
7. THE developer SHALL push the branch after each task, open the pull request with the headings of `git.md` and the list of new Swahili strings, and stop for Dominic to review and merge.

## Resolved questions

Thirteen questions were raised while reading the brief and the repository. Dominic accepted the recommended default of every one. The design cites them by number.

1. **Show Search_Trust in search results?** Yes. The Result_Card shows one line, "Vouched for by N people", only when N is above 0, with no query or ranking change (Requirement 16). The number counts featured public vouches even when the subject hid them (NQ-4), so a subject cannot lower it by hiding.
2. **Vouch form: dialog or own route?** Its own `(app)` route under `/vouches`, because the form needs the author's circle names and the circle silence test forbids the public profile code from importing circle code (Fact 7). The profile page only links to it (Requirement 2).
3. **Edit a vouch after it is featured?** Yes. The Database allows it and the position stays. Narrowing the audience stops it counting in search, which the note of Requirement 7.2 explains (Requirement 4).
4. **Top 8 with fewer than eight: list or grid?** A plain list with no empty slots, so nothing reveals how many vouches the viewer cannot see (Requirements 11.4 and 14.6).
5. **Many endorsements: cap or pagination?** Show the first 6 and put the rest behind a native `<details>` "Show all" on the same page, with no new route and no JavaScript. The Page_Items_Function returns every row at once, so this shortens the page, not the data (Requirement 14.7).
6. **Delete a featured vouch, and the positions?** Yes, after a confirm dialog. The other positions stay as stored, the page and the screen order by position without closing gaps, and the next `set_top8` call renumbers them from 1. "N of 8" counts the featured vouches (Requirements 4.5 and 7.3).
7. **What is a business profile's Top 8 called?** "Top 8" for a person and "Trusted partners" for a business, both from the String_Catalogue, with the Swahili for Dominic to review. The Section_List takes the heading as a prop (Requirement 14.5).
8. **Do the preview and the real page share one Section_List?** Yes (Requirement 13).
9. **How is the page cached?** Every non prefetch profile response is `private, no-store`, signed in or not, and the Service_Worker stores no page (Requirement 15).
10. **Empty sections: preview line versus no frame on the page?** One Section_List with an explicit prop for the empty rule (preview shows the line, page shows nothing), so the two cannot drift in anything else (Requirement 13.3).
11. **Button when the two profiles are not connected?** No Vouch_Button (row 9 of Requirement 1.2). The Relationship_Button already offers Connect or Follow.
12. **A hidden vouch missing from the subject's Endorsements?** Accepted as a known limit: the Database leaves a Hidden_Vouch out of the subject's page for every viewer, including the author, so an author who looks can infer it. It is documented in `docs/SECURITY.md` among the silence rules and in decision 017, and no other signal is added (Requirements 10.5 and 10.6). The `updated_at` leak found alongside it is decided separately: it is fixed by the Updated_At_Migration (Fact 9, Requirements 18 and 25). Dominic has already approved that migration, the live check is done and confirmed, and the developer still describes it in the chat before applying it (Requirement 18.5).
13. **Show `content` rows on the real page before their renderers exist?** No. The page shows only `top8` and `received`, the Preview_Screen keeps showing everything through the Generic_Card, and each later spec adds its section to the page with its renderer (Requirement 11.5).

## Known limits

- A Hidden_Vouch is absent from the subject's Endorsements for every viewer, which an author who looks can notice. Dominic accepted this (resolved question 12) and it is recorded in decision 017 and `docs/SECURITY.md` (Requirement 10.6).
- The profile page loads every Endorsement row at once and the cap only shortens the page (resolved question 5).
- Author and subject names come from one `.in("id", ids)` read, which holds about 150 uuids in the URL (decision 011). A page with more cards than that would need chunking.
- Reading the audience of every Written_Vouch may take one call per vouch, because no batch function exists (Requirement 26.2).
- Vouch text is public user content and there is no report or block function yet (`docs/LEGAL.md`).
- A subject cannot decline (delete) a vouch, only hide it (decision NQ-4).
- The "Vouched for by N people" number in search can be higher than the number of Endorsements a visitor sees on the page, because hidden vouches still count (resolved question 1).
- A person who manages a business and views its page while acting as themselves sees no Owner_Prompt, because the viewer is the Acting_Profile (Requirement 14.8).
- `content_items.updated_at` is also selectable by `anon` and `authenticated`, but `content_items` has no hidden flag, so it is out of scope here (Requirement 25.5).
- No signed in end to end test is planned, because the seeded demo emails cannot receive a magic link (Specs 02 to 04).
- No property test runs in this spec. A clean run of every property file before launch is a row in the "Before real users" table of `docs/LEGAL.md` (Requirement 29).

## Document conflicts: resolved

1. **Vouch audience default: resolved.** `product.md` said a vouch defaults to connections. The Database (Spec 00 Requirement 14.10, decision NQ-2, `create_vouch`) and the brief say `public`. This spec follows the Database (Requirement 2.4). Dominic asked for a separate docs commit, and it is done ("docs(kiro): make public the default audience of a vouch"): `product.md` now says a vouch defaults to public and all other new items default to connections. No task of this spec edits `product.md`.
2. **Property tests: resolved.** None is written or run in this spec (Requirement 29). The pre launch run is already a row in the `docs/LEGAL.md` checklist ("docs(kiro): add pre launch property test run to legal checklist"). Note: `tests/property/` holds eight `*.property.test.ts` files (circle-access, circle-privacy, relationships, search, story-label, top8, view-as, visibility), while Dominic said seven; the LEGAL.md row says "every property file" without a number.
3. **Empty sections: accepted.** One Section_List with an explicit prop for the empty rule (resolved question 10, Requirement 13).
4. **Direct `vouches` queries: accepted.** Allowed in one module only, scoped to the author, and enforced by the Silence_Test (Requirement 28.3).
5. **Smaller points: accepted.** The reserved word count rises from 33 to 34 (Requirements 18 and 33). The Top8_Card reads the Card_Profile_Fields in one extra query on the Public_Profile_Fields (Requirement 11.7). The Advisor_Baseline stays 6 `anon` and 28 `authenticated` function warnings plus leaked password protection, unchanged by either migration.
