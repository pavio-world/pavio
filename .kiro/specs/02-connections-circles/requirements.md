# Requirements Document

## Introduction

Spec 00 put the rules for relationships, circles and business pages into the database. Spec 01 built the app shell, sign in, onboarding and acting as. Spec 02 builds the screens and server code that let people use those rules: open a profile by its handle, connect with people, follow businesses, answer requests, organise accepted connections into private circles, create and edit a business page, and edit their own person profile.

This spec also builds the smallest public profile page that can carry a Connect or Follow button. It builds no search, vouches, stories, writing, gallery, notifications screen, view as, photo upload or manager invites.

Done means: as Amina I can open Brian's page by his handle, send a connection request, and Brian can accept it from the requests screen. I can follow a business, and a business can connect with another business. I can create circles, give them a private name, optionally switch on a member label, and add and remove my accepted connections, and none of those people is ever told. I can create a business page in one step that either fully succeeds or fully fails, switch to it with the Profile_Switcher and act as it. I can edit my own display name, bio and "what I do" tags. The type check, unit tests, lint, build, touched pgTAP files and advisors pass, and the privacy, security and design reviews have no open Critical or High finding.

Sources of truth, in order: `.kiro/steering/product.md` and `privacy.md`, then the other steering files, `AGENTS.md`, the docs in `docs/`, decision 003, and the Spec 00 and Spec 01 requirements and designs. Database facts below come from the applied migrations: `20261125192048_setup_private_schema_and_privileges.sql`, `20261125211353_create_profiles_and_acts_as.sql`, `20261125211434_fix_profiles_insert_policy_initplan.sql`, `20261125214251_create_business_details.sql`, `20261125221237_create_relationships.sql`, `20261125223556_create_relationship_functions.sql`, `20261125230618_create_circles.sql`, `20261125233543_fix_circle_label_prefill_only_on_switch_on.sql`, `20261125195133_create_lookup_tables.sql` and `20261201074502_reserve_app_route_handles.sql`.

Dominic's answers to the open questions are recorded in "Decisions" at the end of this document, and the requirements below follow them. No question is open.

## Glossary

- **App**: the Next.js application under `src/`.
- **Database**: the hosted Supabase Postgres project `pavio`.
- **Viewer**: anyone who loads a page, signed in or not.
- **Interface_Language**: `en` or `sw`, the language the App shows to the current Viewer (Spec 01).
- **Relationship**: a row of `public.relationships`, of type `connection` or `follow`.
- **Service_Worker**: the Serwist worker served from `/serwist/sw.js` (Spec 01).
- **Migration_Workflow**: the steps in `.kiro/steering/supabase.md`: `apply_migration`, `supabase migration fetch --yes`, advisors, type regeneration, commit.
- **Signed_Out_Visitor**: a browser with no valid Supabase session.
- **Signed_In_User**: a browser with a valid Supabase session.
- **Onboarded_User**: a Signed_In_User who has a Person_Profile and the current terms acceptances (Spec 01).
- **Person_Profile** and **Business_Profile**: rows of `public.profiles` with type `person` or `business`.
- **Managed_Profile**: any profile that `public.my_profiles()` returns for the Signed_In_User.
- **Acting_Profile**: the Managed_Profile the Signed_In_User acts as, returned by `getActingContext()` in `src/features/acting-as/helper.ts` (the Acting_As_Helper). The `pavio_acting` cookie is only a hint.
- **Profile_Switcher**: `src/components/profile-switcher.tsx`, mounted in the App_Shell.
- **App_Shell**: the layout of the `(app)` route group, `src/app/(app)/layout.tsx`. Today its `NAV` list holds four non link placeholders: `nav.edit`, `nav.circles`, `nav.notifications` and `nav.search`.
- **Page_Profile**: the profile whose Public_Profile_Page is open.
- **Public_Profile_Page**: the page at `/[handle]` in the `(public)` route group.
- **Public_Profile_Fields**: the columns in `PUBLIC_PROFILE_COLUMNS` (`src/lib/supabase/columns.ts`), and every column of `public.business_details`.
- **Initials_Avatar**: a circle filled with the Page_Profile's dot colour that shows the first letters of the display name.
- **Relationship_RPCs**: `public.request_relationship`, `public.respond_to_connection` and `public.remove_relationship` (writes), and `public.my_relationships` and `public.relationship_counts` (reads), from migration `20261125223556`.
- **Relationship_View**: one row of `public.my_relationships(p_acting)`: relationship id, type, direction (`outgoing` or `incoming`), status, and the other profile's id, handle, display name and type. A declined connection reads as `pending` to its requester.
- **Accepted_Connection**: a Relationship of type `connection` with status `accepted`.
- **Follower**: a Person_Profile with a Relationship of type `follow` to a Business_Profile.
- **Relationship_Counts**: the output of `public.relationship_counts(p_profile_id)`: `connections` and `followers`, with no ids, handles or names.
- **Relationship_Button**: the control in the Public_Profile_Page header that shows the Acting_Profile's relationship with the Page_Profile and offers the next action.
- **Button_Decision_Function**: a pure TypeScript function that takes the viewer state, the Managed_Profile ids, the Page_Profile id and type, and the matching Relationship_View (or none), and returns one Button_State.
- **Button_State**: one of `none`, `sign_in`, `finish_setup`, `connect`, `request_sent`, `respond`, `connected`, `follow` and `following`.
- **Requests_Screen**: the page at `/connections` in the `(app)` route group.
- **Circle**: a row of `public.circles` owned by a profile (`owner_profile_id`).
- **Private_Name**: `circles.private_name`, 1 to 50 characters, unique per owner case insensitively (`circles_owner_name_uq`).
- **Member_Label_Switch**: `circles.show_member_label`, off by default, shown to the owner as "Show a label to people in this circle".
- **Member_Label**: `circles.member_label`, 1 to 50 characters, optional.
- **All_Followers_Circle**: the Circle with `is_all_followers = true` and Private_Name `all followers` that `private.profiles_after_insert` creates for every Business_Profile. Its members are computed from current Followers at every read.
- **Circle_Member**: a row of `public.circle_members`.
- **Circles_Screen**: the page at `/circles` in the `(app)` route group.
- **Circle_Detail_Screen**: the page at `/circles/[id]` in the `(app)` route group, where `id` is the Circle uuid.
- **Business_Create_Screen**: the page at `/business/new` in the `(app)` route group.
- **Business_Edit_Screen**: the page at `/business/edit` in the `(app)` route group, which edits the Acting_Profile when it is a Business_Profile.
- **Business_Fields**: display name (`profiles.display_name`), handle (`profiles.handle`), category (`business_details.category`), location (`profiles.city`), short bio (`profiles.bio`) and dot colour (`profiles.dot_colour`).
- **Create_Business_Function**: the new Database function `public.create_business`, added by this spec, that creates a Business_Profile, its `business_details` row, its owner `profile_managers` row and its All_Followers_Circle in one transaction.
- **Owner_Manager_Row**: the `public.profile_managers` row with role `owner` that makes a login the owner of a Business_Profile. Today `private.profiles_after_insert` (latest version in `20261125230618_create_circles.sql`) inserts it with `auth.uid()` after every Business_Profile insert when `auth.uid()` is not null, and `profile_managers_profile_user_key` allows one row per profile and login.
- **Handle_Change_Dialog**: the confirmation dialog on the Business_Edit_Screen that warns that shared links to the old handle stop working.
- **Person_Edit_Screen**: the page at `/edit` in the `(app)` route group, which edits the Acting_Profile when it is a Person_Profile. `edit` is already a Reserved_Handle (`20261125195133_create_lookup_tables.sql`).
- **Person_Fields**: display name (`profiles.display_name`, 1 to 80 characters, `profiles_display_name_length`), bio (`profiles.bio`, at most 1000 characters, `profiles_bio_length`) and "what I do" tags (`profiles.what_i_do`, a `text[]`, not null, default empty).
- **Tag_Rule**: the rule of `private.tags_valid` (`20261125192048_setup_private_schema_and_privileges.sql`), enforced by the check `profiles_what_i_do_valid`: at most 20 tags, each 1 to 40 characters, lowercase and trimmed. Before the check, `private.profiles_before_write` (`20261125211353`) lowercases and trims each tag, drops empty tags and duplicates, and keeps first seen order.
- **Server_Action**: a Next.js server action that writes through the Server_Client (`src/lib/supabase/server.ts`) built from the user's session.
- **Error_Map**: `mapDbError` in `src/lib/supabase/errors.ts`, which turns a database error code and message key into a string key. Today it maps `profile.handle_reserved`, `profiles_handle_uq`, `profiles_owner_user_uq` and `profiles_handle_format`, and returns `error.generic` for anything else.
- **String_Catalogue**: `src/config/strings/en.ts` and `src/config/strings/sw.ts`, read through `t()` in `src/lib/i18n`.
- **Not_Found_Page**: `src/app/not-found.tsx`, the single page for a missing or hidden item.
- **Reserved_Handles**: the rows of `public.reserved_handles`, 31 words today.
- **Route_Coverage_Test**: `src/lib/supabase/reserved-handles.test.ts`.
- **Network_Only_List**: `NETWORK_ONLY_PREFIXES` in `src/lib/pwa/network-only.ts`.
- **App_Route_List**: `APP_ROUTES` in `src/proxy.ts`, which drives the signed out redirect to `/sign-in?next=` and the `Cache-Control: private, no-store` header.
- **Advisor_Baseline**: the security advisor output of exactly 6 `anon` function warnings, 27 `authenticated` function warnings and the leaked password protection warning. This is the baseline before the Create_Business_Migration.
- **New_Advisor_Baseline**: the Advisor_Baseline with 28 `authenticated` function warnings in place of 27, the one extra warning being the Create_Business_Function. This is the baseline after the Create_Business_Migration, and it stays the same after the Insert_Policy_Migration.
- **Business_Limit**: the maximum of 10 Business_Profiles that one login may control (decision k), counted as in Requirement 13.22.
- **Direct_Insert_Path**: an insert into `public.profiles` with type `business` by the `authenticated` role, which the policy `profiles_authenticated_insert` (as altered by `20261125211434`) allows today for any login that has a Person_Profile, whatever the Acting_Profile. This spec closes it (decision j).
- **Create_Business_Migration**: the first new migration of this spec beyond the reserved handles migration; it creates the Create_Business_Function (Requirement 13).
- **Insert_Policy_Migration**: the second new migration of this spec beyond the reserved handles migration, applied after the Create_Business_Migration; it alters `profiles_authenticated_insert` to close the Direct_Insert_Path (Requirement 19).
- **Immutable_Fields_Guard**: the update branch of `private.profiles_before_write` (`20261125211353_create_profiles_and_acts_as.sql`, never replaced), which raises `PT422` with message `profile.immutable` when an update changes `type` or `owner_user_id`.
- **Unit_Suite**, **E2E_Suite**, **pgTAP_Suite**, **Property_Suite**: the Vitest unit project (`npm test`), Playwright (`npm run test:e2e`), `supabase/tests/` and `tests/property/`.

## Requirements

### Area 1: Public profile page

### Requirement 1: Profile page by handle

**User Story:** As anyone, signed in or not, I want to open a person's or a business's page at `pavio.world/<handle>`, so that I can see who they are and connect or follow.

#### Acceptance Criteria

1. WHEN a Viewer requests `/[handle]` and a Person_Profile or Business_Profile has that handle, THE App SHALL render the Public_Profile_Page for that profile, for a Signed_Out_Visitor and a Signed_In_User alike.
2. WHEN the App looks up the handle of a Public_Profile_Page, THE App SHALL lowercase the path segment before the lookup.
3. IF the lowercased path segment does not match `^[a-z][a-z0-9_]{2,29}$`, THEN THE App SHALL render the Not_Found_Page without querying the Database.
4. IF no profile has the handle, THEN THE App SHALL render the Not_Found_Page with HTTP status 404.
5. IF a profile has the handle but the Database returns no row for the Viewer, THEN THE App SHALL render the same Not_Found_Page with the same HTTP status and body as for a missing handle.
6. THE App SHALL read the Page_Profile through the Server_Client using only the Public_Profile_Fields, under the existing `profiles` and `business_details` select policies.
7. THE App SHALL contain no visibility rule in TypeScript for the Public_Profile_Page; the Database policies and functions decide what a Viewer can read.
8. THE Public_Profile_Page SHALL show only: display name, handle, Initials_Avatar in the Page_Profile's dot colour, the "what I do" tags, the bio, the Relationship_Counts, the Relationship_Button, and, for a Business_Profile, its category and location.
9. WHEN the Page_Profile has an empty bio, no tags, no category or no location, THE Public_Profile_Page SHALL omit that field and its heading.
10. THE Public_Profile_Page SHALL show the Initials_Avatar in place of a photo; photo upload waits for a later spec (decision b).
11. THE App SHALL read the Relationship_Counts only through `public.relationship_counts`, and THE Public_Profile_Page SHALL show the number of connections for a Person_Profile and the numbers of followers and connections for a Business_Profile.
12. THE Public_Profile_Page SHALL carry a `robots` meta value of `noindex`, and THE sitemap (`src/app/sitemap.ts`) SHALL list no Public_Profile_Page (decision a).
13. WHILE the Acting_Profile is the Business_Profile shown on the Public_Profile_Page, THE Public_Profile_Page SHALL show a link to the Business_Edit_Screen.
14. WHEN a Signed_In_User loads a Public_Profile_Page, THE App SHALL send the response with `Cache-Control: private, no-store`, because the Relationship_Button depends on the session.
15. THE Public_Profile_Page SHALL always show the display name of the Page_Profile, whichever other fields are empty; criterion 9 never omits the display name.
16. WHILE the Acting_Profile is the Person_Profile shown on the Public_Profile_Page, THE Public_Profile_Page SHALL show a link to the Person_Edit_Screen.

### Area 2: Connect, follow and answer requests

### Requirement 2: Relationship button decision

**User Story:** As a person or a business, I want the button on a page to show exactly where we stand and what I can do next, so that I never send a request that the rules forbid.

#### Acceptance Criteria

1. THE App SHALL decide the Button_State only through the Button_Decision_Function, and THE Button_Decision_Function SHALL be a pure function with no database or network access.
2. WHEN the Viewer is a Signed_Out_Visitor, THE Button_Decision_Function SHALL return `sign_in`.
3. WHEN the Viewer is a Signed_In_User who is not an Onboarded_User, THE Button_Decision_Function SHALL return `finish_setup` (decision e).
4. WHEN the Page_Profile id is one of the Signed_In_User's Managed_Profile ids, THE Button_Decision_Function SHALL return `none`.
5. WHEN the Acting_Profile is a Business_Profile and the Page_Profile is a Person_Profile, THE Button_Decision_Function SHALL return `none`.
6. WHEN the Acting_Profile is a Person_Profile, the Page_Profile is a Business_Profile and no Relationship_View of type `follow` exists, THE Button_Decision_Function SHALL return `follow`.
7. WHEN the Acting_Profile is a Person_Profile, the Page_Profile is a Business_Profile and an outgoing Relationship_View of type `follow` exists, THE Button_Decision_Function SHALL return `following`.
8. WHEN the Acting_Profile and the Page_Profile have the same profile type and no Relationship_View of type `connection` exists, THE Button_Decision_Function SHALL return `connect`.
9. WHEN the Acting_Profile and the Page_Profile have the same profile type and an outgoing Relationship_View of type `connection` has status `pending` or `declined`, THE Button_Decision_Function SHALL return `request_sent`.
10. WHEN the Acting_Profile and the Page_Profile have the same profile type and an incoming Relationship_View of type `connection` has status `pending`, THE Button_Decision_Function SHALL return `respond`.
11. WHEN the Acting_Profile and the Page_Profile have the same profile type and a Relationship_View of type `connection` has status `accepted`, THE Button_Decision_Function SHALL return `connected`.
12. WHEN the Acting_Profile and the Page_Profile have the same profile type and an incoming Relationship_View of type `connection` has status `declined`, THE Button_Decision_Function SHALL return `connect`.
13. WHEN the Viewer is a Signed_Out_Visitor, THE Button_Decision_Function SHALL return `sign_in` whatever Page_Profile and Relationship_View it receives.
14. WHEN the Viewer is a Signed_In_User who is not an Onboarded_User, THE Button_Decision_Function SHALL return `finish_setup` whatever Page_Profile, Managed_Profile ids and Relationship_View it receives.
15. WHEN the Viewer is an Onboarded_User and the Page_Profile id is one of the Managed_Profile ids, THE Button_Decision_Function SHALL return `none` whatever Relationship_View it receives.
16. WHEN the Viewer is an Onboarded_User, the Acting_Profile is a Business_Profile and the Page_Profile is a Person_Profile, THE Button_Decision_Function SHALL return `none` whatever Relationship_View it receives.
17. THE Button_Decision_Function SHALL return a Button_State from criteria 6 to 12 only for an input that matches none of criteria 2 to 5.
18. WHEN the Button_State is `none`, THE Public_Profile_Page SHALL render no Relationship_Button.
19. WHEN the Button_State is `sign_in`, THE Relationship_Button SHALL be a link labelled "Sign in to connect" to `/sign-in?next=/<handle>`, and the existing sign in and onboarding flow SHALL return the Signed_In_User to `/<handle>` through `isSafeReturnPath`.
20. WHEN the Button_State is `finish_setup`, THE Relationship_Button SHALL be a link to `/onboarding?next=/<handle>` (decision e).
21. THE Relationship_Button SHALL show `request_sent` as "Request sent" with a Withdraw action, `respond` as Accept and Decline actions, `connected` as "Connected" with a Remove action, and `following` as "Following" with an Unfollow action.
22. THE App SHALL record the Button_Decision_Function and its table of states in `docs/decisions/009-relationship-button.md`.

### Requirement 3: Relationship writes

**User Story:** As a person or a business, I want to connect, follow, accept, decline, withdraw and remove, so that I can build my connections, and every action happens as the profile I chose.

#### Acceptance Criteria

1. THE App SHALL write relationships only by calling `public.request_relationship`, `public.respond_to_connection` and `public.remove_relationship` from Server_Actions, and SHALL read them only through `public.my_relationships` and `public.relationship_counts` (decision 003).
2. WHEN a Server_Action changes a relationship, THE Server_Action SHALL take the Acting_Profile from the Acting_As_Helper on the server and SHALL ignore any acting profile id sent by the browser.
3. WHEN a Server_Action receives a profile id or relationship id from the browser, THE Server_Action SHALL validate it with a Zod uuid schema before calling the Database.
4. WHEN the Acting_Profile sends a request from the `connect` state, THE Server_Action SHALL call `public.request_relationship` with type `connection`.
5. WHEN the Acting_Profile acts from the `follow` state, THE Server_Action SHALL call `public.request_relationship` with type `follow`.
6. WHEN the target accepts or declines from the `respond` state or the Requests_Screen, THE Server_Action SHALL call `public.respond_to_connection` with the relationship id and `true` or `false`.
7. WHEN the Acting_Profile withdraws, removes or unfollows, THE Server_Action SHALL call `public.remove_relationship` with the relationship id.
8. WHEN the Acting_Profile chooses Remove on an Accepted_Connection, THE App SHALL ask for confirmation with a message saying that the person also leaves every Circle of both profiles and is not told.
9. WHEN a relationship write succeeds, THE App SHALL re-render the Public_Profile_Page or the Requests_Screen with the new Button_State and the new Relationship_Counts.
10. THE App SHALL show a request whose sender was declined as "Request sent", and SHALL show no text, state or count that tells the sender about the decline.
11. THE Error_Map SHALL map `acting.not_allowed` (PT403), `relationship.exists` (PT409), `relationship.not_found` (PT404), `relationship.bad_transition` (PT422), `relationship.profile_not_found` (PT404), `relationship.self`, `relationship.managed_page`, `relationship.business_to_person`, `relationship.follow_shape`, `relationship.connection_shape` (PT422) and `relationship.only_target_responds` (PT403) each to a String_Catalogue key.
12. THE Error_Map SHALL map `relationship.exists` to the same message for a pending request and a declined request.
13. THE Error_Map SHALL map `relationship.profile_not_found` and `relationship.not_found` to the same "no longer available" message.
14. IF a relationship write fails with any error the Error_Map does not list, THEN THE App SHALL show `error.generic` and SHALL show no database text.

### Requirement 4: Requests screen

**User Story:** As a person or a business, I want one screen with my incoming requests, my sent requests and my connections, so that I can answer and tidy them in one place.

#### Acceptance Criteria

1. THE Requests_Screen SHALL list the Relationship_Views of the Acting_Profile, read once through `public.my_relationships`.
2. THE Requests_Screen SHALL show incoming pending connections with Accept and Decline, outgoing pending connections with Withdraw, and Accepted_Connections with Remove.
3. WHILE the Acting_Profile is a Business_Profile, THE Requests_Screen SHALL also list the Business_Profile's Followers without a remove action, because only a Follower can end a Follow (Spec 00 Req 8.14).
4. WHILE the Acting_Profile is a Person_Profile, THE Requests_Screen SHALL also list the Business_Profiles the Acting_Profile follows, with Unfollow.
5. THE Requests_Screen SHALL hide incoming connections with status `declined`.
6. THE Requests_Screen SHALL link each listed profile to its Public_Profile_Page.
7. WHEN a list on the Requests_Screen is empty, THE Requests_Screen SHALL show a translated empty state with one next step.
8. WHEN the Acting_Profile changes through the Profile_Switcher, THE Requests_Screen SHALL show the lists of the new Acting_Profile.

### Requirement 5: Navigation and routing

**User Story:** As a signed in person, I want real links to connections, circles and my profile editor in the shell, so that I can reach them from any screen.

#### Acceptance Criteria

1. THE App_Shell SHALL add a new navigation link labelled "Connections" to the Requests_Screen, because the `NAV` list in `src/app/(app)/layout.tsx` has no connections placeholder today.
2. THE App_Shell SHALL replace the `nav.circles` placeholder with a link to the Circles_Screen.
3. THE App_Shell SHALL replace the `nav.edit` placeholder with a link to the Person_Edit_Screen; the Person_Edit_Screen sends an Acting_Profile that is a Business_Profile on to the Business_Edit_Screen (Requirement 15.3).
4. THE App_Shell SHALL keep `nav.notifications` and `nav.search` as non link placeholders marked "coming later".
5. THE App_Shell SHALL mark the link of the current screen with `aria-current="page"`.
6. THE App SHALL add `/connections`, `/circles`, `/business` and `/edit` to the App_Route_List, so a Signed_Out_Visitor who requests any of them or a path under them is redirected to `/sign-in?next=<path>` and every response carries `Cache-Control: private, no-store`.
7. WHEN a Signed_Out_Visitor requests a path under `/connections`, `/circles`, `/business` or `/edit`, THE App SHALL set `next` to the exact requested path, including any sub-path such as `/circles/<id>`. A Circle uuid in a URL is allowed; a Private_Name or Member_Label in a URL is not (Requirement 7.2).
8. THE App SHALL add `/connections`, `/circles`, `/business` and `/edit` to the Network_Only_List.
9. THE App SHALL add `/connections`, `/circles`, `/business` and `/edit` to the `disallow` list in `src/app/robots.ts`.
10. THE `/home` page SHALL show a link to the Business_Create_Screen.

### Area 3: Circles

### Requirement 6: Circles list

**User Story:** As a page owner, I want to create, rename and delete my circles, so that I can organise the people I know in my own words.

#### Acceptance Criteria

1. THE Circles_Screen SHALL list the Circles whose owner is the Acting_Profile, read through the Server_Client under the existing `circles` policies, in ascending `created_at` then `id` order.
2. WHEN the Acting_Profile creates a Circle with a valid Private_Name, THE Server_Action SHALL insert the Circle with `owner_profile_id` set to the Acting_Profile id taken from the Acting_As_Helper.
3. WHEN the Acting_Profile renames a Circle, THE Server_Action SHALL update only `private_name` and SHALL leave `member_label` unchanged (Spec 00 Req 9.7).
4. WHEN the Acting_Profile deletes a Circle, THE App SHALL ask for confirmation, and THE Server_Action SHALL delete the Circle; the Database then removes its Circle_Members.
5. THE Zod schema for a Private_Name SHALL trim the value and accept 1 to 50 characters.
6. IF the Database rejects a Private_Name with `23505` on `circles_owner_name_uq`, THEN THE App SHALL show a translated "You already have a circle with this name" message.
7. IF an update or delete of a Circle affects no row, THEN THE App SHALL show the Not_Found_Page or a translated "not found" message, the same for a missing Circle and a Circle of another owner.
8. THE Circles_Screen SHALL show one short translated line saying that nothing can be shared to a circle yet.
9. WHEN the Acting_Profile has no Circle other than the All_Followers_Circle, THE Circles_Screen SHALL show a translated empty state with a create action.

### Requirement 7: Private names stay private

**User Story:** As a page owner, I want the names I give my circles to stay mine, so that nobody ever learns what I call them.

#### Acceptance Criteria

1. THE App SHALL render a Private_Name only on the Circles_Screen and the Circle_Detail_Screen, and only to a Signed_In_User for whom the Database returns the Circle.
2. THE App SHALL identify a Circle in every URL by its uuid only, and SHALL place no Private_Name or Member_Label in a URL, a page title, a metadata field, a log line or an error message.
3. THE App SHALL send no Private_Name to any Public_Profile_Page, the Requests_Screen or any response that a profile other than the owner can load.
4. THE App SHALL show the All_Followers_Circle with a translated name from the String_Catalogue, not with the stored Private_Name text.

### Requirement 8: Member label switch

**User Story:** As a page owner, I want to choose per circle whether its members may see a label, so that I decide exactly what they see.

#### Acceptance Criteria

1. THE Circle_Detail_Screen SHALL show the Member_Label_Switch with the text "Show a label to people in this circle", off for a new Circle.
2. WHILE the Member_Label_Switch is off, THE Circle_Detail_Screen SHALL hide the Member_Label field.
3. WHEN the owner turns the Member_Label_Switch on and the Circle has no stored Member_Label, THE Circle_Detail_Screen SHALL show the Member_Label field pre filled with the Private_Name.
4. WHEN the owner turns the Member_Label_Switch on and the Circle has a stored Member_Label, THE Circle_Detail_Screen SHALL show the Member_Label field filled with the stored Member_Label (Spec 00 Req 9.8).
5. WHEN the owner saves with the Member_Label_Switch on, THE Server_Action SHALL write `show_member_label` and `member_label` only through the columns granted for update (`private_name`, `show_member_label`, `member_label`).
6. WHEN the owner turns the Member_Label_Switch off, THE Server_Action SHALL set `show_member_label` to false and SHALL leave the stored Member_Label unchanged.
7. THE Zod schema for a Member_Label SHALL trim the value and accept 1 to 50 characters while the Member_Label_Switch is on.
8. IF the Database rejects the write with `PT422 circle.label_required`, `23514` on `circles_member_label_length` or `23514` on `circles_label_when_shown`, THEN THE App SHALL show a translated "Enter a label of 1 to 50 characters" message.
9. THE App SHALL compute the label shown to members with a pure function that returns the Member_Label while the Member_Label_Switch is on and nothing while it is off.

### Requirement 9: Circle members

**User Story:** As a page owner, I want to add and remove my accepted connections in a circle, so that each circle holds the right people, and they are never told.

#### Acceptance Criteria

1. THE Circle_Detail_Screen SHALL list the Circle's Circle_Members with display name and handle, read through the existing `circle_members` policies and the public `profiles` columns.
2. THE Circle_Detail_Screen SHALL offer as candidates only the Acting_Profile's Accepted_Connections and, for a Business_Profile owner, its Followers, taken from `public.my_relationships`, excluding profiles already in the Circle.
3. WHEN the owner adds a candidate, THE Server_Action SHALL insert one Circle_Member row with the Circle id and the candidate's profile id.
4. WHEN the owner removes a Circle_Member, THE Server_Action SHALL delete that Circle_Member row.
5. THE App SHALL allow one profile to be a Circle_Member of any number of Circles.
6. IF the Database rejects an addition with `PT422 circle.member_not_connected` or `PT422 circle.self`, THEN THE App SHALL show only the translated message "This person is not a connection yet".
7. IF the Database rejects an addition with `23505` on `circle_members_circle_member_key`, THEN THE App SHALL treat the addition as done and show the current members.
8. WHEN a relationship is removed, THE App SHALL rely only on the Database trigger `private.relationships_after_delete` to remove the other profile from the Circles of both profiles; App code that deletes Circle_Member rows as part of a relationship removal fails this criterion even when the screen shows the right members.
9. WHEN a relationship is removed, THE Circle_Detail_Screen SHALL show the updated members on its next render.
10. THE Circle_Detail_Screen SHALL show a short translated line saying that removing a connection also removes them from every circle.

### Requirement 10: Silence

**User Story:** As a circle member, I want never to learn that I was put in or taken out of a circle, so that circles stay private.

#### Acceptance Criteria

1. WHEN the owner adds or removes a Circle_Member, or creates, renames, labels or deletes a Circle, THE App SHALL send no email, write no notification row, and show nothing to the member.
2. THE App SHALL add no Database trigger, function or table that records or reveals Circle membership to a member.
3. THE App SHALL show on the Public_Profile_Page, the Requests_Screen and every other page a non owner can load no Circle name, Member_Label, Circle count or Circle membership.
4. THE privacy review SHALL check criteria 1 to 3 explicitly and record the result in the pull request.
5. THE pgTAP_Suite SHALL include a new test file, `supabase/tests/20_circle_silence.test.sql`, that creates, renames, labels (switch on and off), adds a member to, removes a member from and deletes a Circle as its owner, and checks that the `notifications` row count of every profile is unchanged after each action (criterion 1).

### Requirement 11: All followers circle

**User Story:** As a business, I want my built in all followers audience shown as a fixed entry, so that I understand it holds every follower automatically.

#### Acceptance Criteria

1. WHILE the Acting_Profile is a Business_Profile, THE Circles_Screen SHALL show the All_Followers_Circle first, marked as built in, with the follower count from `public.relationship_counts`.
2. THE Circles_Screen and the Circle_Detail_Screen SHALL offer no rename, delete, add member or remove member action for the All_Followers_Circle, because the Database rejects each with `circle.all_followers_fixed`.
3. THE Circle_Detail_Screen SHALL offer the Member_Label_Switch and the Member_Label for the All_Followers_Circle under Requirement 8, because the column grants and `private.circles_before_write` accept those two columns for it (Spec 00 Req 10.7).
4. THE Circle_Detail_Screen of the All_Followers_Circle SHALL state in a translated line that every follower is in it automatically, and SHALL list no members one by one.
5. WHEN the owner turns on the Member_Label_Switch of the All_Followers_Circle, THE Circle_Detail_Screen SHALL pre fill the Member_Label field with the translated All_Followers_Circle name in the Interface_Language, not with the stored Private_Name text (decision d).
6. IF the Database rejects a write with `PT422 circle.all_followers_fixed`, THEN THE App SHALL show `error.generic`.

### Area 4: Business pages and profile editing

### Requirement 12: Create a business page

**User Story:** As a person who runs a business, I want to create its page in one step, so that customers and other businesses can find and follow it, and I never end up with a half made page.

#### Acceptance Criteria

1. THE Business_Create_Screen SHALL ask for the Business_Fields with native form controls and translated labels.
2. THE Zod schema for the Business_Fields SHALL use `handleSchema` and `displayNameSchema` from `src/features/onboarding/schema.ts`, the six dot colours of the `dot_colour` enum, a category of at most 80 characters, a location of at most 80 characters and a bio of at most 1000 characters, all trimmed, with empty optional values stored as null.
3. WHEN an Onboarded_User submits the Business_Create_Screen, THE Server_Action SHALL validate the Business_Fields with the Zod schema on the server before calling the Database.
4. WHEN the Business_Fields are valid, THE Server_Action SHALL call the Create_Business_Function once through the Server_Client, passing the Acting_Profile id taken from the Acting_As_Helper on the server and ignoring any acting profile id sent by the browser.
5. IF the Create_Business_Function fails, THEN THE App SHALL show a translated message from the Error_Map, and THE Database SHALL hold no `profiles`, `business_details`, `profile_managers` or `circles` row from the attempt (Requirement 13.8).
6. WHEN the Create_Business_Function returns the new Business_Profile id, THE Server_Action SHALL switch the Acting_Profile to the new Business_Profile with `switchActingProfile` and redirect to the new Public_Profile_Page.
7. WHEN the business is created, THE Profile_Switcher SHALL list it, because it reads `public.my_profiles()`.
8. IF the Database rejects the handle with `PT422 profile.handle_reserved` or `23505` on `profiles_handle_uq`, THEN THE App SHALL show `onboarding.handleTaken` on the handle field.
9. IF the Database rejects the handle with `23514` on `profiles_handle_format`, THEN THE App SHALL show `onboarding.handleInvalid` on the handle field.
10. IF the Database rejects the write with `23514` on `profiles_display_name_length`, `profiles_bio_length`, `profiles_city_length` or `business_details_category_length`, THEN THE App SHALL show a translated length message on that field.
11. IF the Create_Business_Function fails with `PT403 acting.not_allowed`, THEN THE App SHALL show the translated message that Requirement 3.11 maps for `acting.not_allowed`.
12. IF the Create_Business_Function fails with `PT403 business.must_act_as_person`, THEN THE App SHALL show a translated message that a business page is created while acting as your own person profile.
13. IF the Database rejects the write with any other error, including `PT422 profile.business_needs_owner` or `42501`, THEN THE App SHALL show `error.generic`.
14. THE Create_Business_Function SHALL be the control that enforces decision i (Spec 00 Req 6.7); any check of the Acting_Profile type in the App is for routing and messages only.
15. WHILE the Acting_Profile is a Business_Profile, THE Business_Create_Screen SHALL show, in place of the form, a translated message that a business page is created while acting as your own person profile.
16. WHILE the Acting_Profile is a Business_Profile, THE Business_Create_Screen SHALL offer an action that switches the Acting_Profile to the Signed_In_User's own Person_Profile with `switchActingProfile`.
17. IF the Create_Business_Function fails with `PT422 business.limit_reached`, THEN THE App SHALL show a translated message on the form that a login can manage up to 10 business pages, and SHALL show no database text.

### Requirement 13: Create business database function

**User Story:** As Dominic, I want business creation to be one database function that checks the acting profile, so that decision i is enforced in the Database and a business is never left half made.

#### Acceptance Criteria

1. THE developer SHALL add one migration that creates `public.create_business(p_acting uuid, p_handle text, p_display_name text, p_category text, p_city text, p_bio text, p_dot_colour public.dot_colour)` returning the new profile `uuid`; the design MAY change parameter names but SHALL keep one parameter for the acting profile and one for each Business_Field, mapped to `profiles.handle`, `profiles.display_name`, `business_details.category`, `profiles.city`, `profiles.bio` and `profiles.dot_colour`.
2. THE Create_Business_Function SHALL be `security definer`, `volatile`, `set search_path = ''`, and use fully qualified names, in the style of `20261125223556_create_relationship_functions.sql`.
3. THE migration SHALL revoke execute on the Create_Business_Function from `public`, `anon` and `authenticated` first, and then grant execute to `authenticated` only.
4. IF `public.acts_as(p_acting)` is false, THEN THE Create_Business_Function SHALL raise `PT403` with message `acting.not_allowed` and write nothing.
5. IF the profile `p_acting` is not a Person_Profile, THEN THE Create_Business_Function SHALL raise `PT403` with message `business.must_act_as_person` and write nothing (Spec 00 Req 6.7, decision i).
6. WHEN the checks of criteria 4, 5 and 21 pass, THE Create_Business_Function SHALL insert one `public.profiles` row of type `business` and one `public.business_details` row for that profile, with a null category when none is given, in the caller's transaction.
7. THE Create_Business_Function SHALL let the existing triggers run unchanged on its inserts: `private.profiles_before_write` (reserved handles, tag normalisation, `owner_user_id` set to null), `private.profiles_after_insert` (Owner_Manager_Row and All_Followers_Circle), the deferred constraint trigger `profiles_business_has_owner`, and `private.business_details_guard`; the migration SHALL change, disable or bypass none of them.
8. IF any insert or trigger inside the Create_Business_Function raises an error, THEN THE Create_Business_Function SHALL let the error end the call, so the Database holds no `profiles`, `business_details`, `profile_managers` or `circles` row from that call.
9. THE Create_Business_Function SHALL rely on `private.profiles_after_insert` to create the single Owner_Manager_Row for `auth.uid()`, and SHALL insert no `profile_managers` row itself, so the call ends with exactly one Owner_Manager_Row and does not hit `profile_managers_profile_user_key`.
10. THE Create_Business_Function SHALL leave the errors raised by triggers and constraints unchanged, including `PT422 profile.handle_reserved`, `23505` on `profiles_handle_uq`, and `23514` on `profiles_handle_format`, `profiles_display_name_length`, `profiles_bio_length`, `profiles_city_length` and `business_details_category_length`.
11. THE Error_Map SHALL map `PT403 business.must_act_as_person` and `PT422 business.limit_reached` each to a translated String_Catalogue key, and SHALL map every error of criteria 4 and 10 to the keys named in Requirement 12.8 to 12.12.
12. THE Create_Business_Function SHALL be the only API path for creating a Business_Profile; the App SHALL insert into `public.profiles` with type `business` or into `public.business_details` for a new business nowhere else, and after the Insert_Policy_Migration the Database SHALL refuse every other insert of a Business_Profile by the `authenticated` role (Requirement 19).
13. THE Create_Business_Migration SHALL change no existing policy, grant, trigger or function; the Insert_Policy_Migration closes the Direct_Insert_Path under Requirement 19.
14. THE pgTAP_Suite SHALL include a new test file for the Create_Business_Function that checks, signed in as a login with a Person_Profile: the call as that Person_Profile succeeds, the new Business_Profile exists, exactly one Owner_Manager_Row exists for the calling login with role `owner`, exactly one `business_details` row exists, and exactly one All_Followers_Circle exists.
15. THE test file SHALL check that a call with `p_acting` set to a Business_Profile the login owns raises `PT403 business.must_act_as_person` and leaves no new profile.
16. THE test file SHALL check that a call with `p_acting` set to a profile the login does not control raises `PT403 acting.not_allowed` and leaves no new profile.
17. THE test file SHALL check that a call whose `business_details` insert fails (a category of 81 characters, `23514` on `business_details_category_length`) leaves no profile with that handle, no `profile_managers` row and no `circles` row for it.
18. THE test file SHALL check the function's security definer setting, its empty `search_path`, that `public` and `anon` cannot execute it, and that `authenticated` can.
19. THE Create_Business_Function SHALL complete the `public.acts_as(p_acting)` check of criterion 4, the Person_Profile check of criterion 5 and the Business_Limit check of criterion 21 before the Create_Business_Function inserts any row into any table.
20. THE test file SHALL check that a call rejected under criterion 4, criterion 5 or criterion 21 leaves the row counts of `public.profiles`, `public.business_details`, `public.profile_managers` and `public.circles` unchanged.
21. IF the signed in login already controls 10 or more Business_Profiles, THEN THE Create_Business_Function SHALL raise `PT422` with message `business.limit_reached` and write nothing, after the checks of criteria 4 and 5 and before any insert.
22. THE Create_Business_Function SHALL count the Business_Limit as the number of `public.profiles` rows of type `business` that the login controls under `private.controls(auth.uid(), id)`, which is every business with a `public.profile_managers` row for `auth.uid()` in any role (`owner` or `manager`), the same set that `public.my_profile_ids()` returns for businesses.
23. THE test file SHALL check, in one case, that a login controlling 9 Business_Profiles can create the 10th, that the call for an 11th raises `PT422 business.limit_reached`, and that the refused call leaves no new profile, `business_details`, `profile_managers` or `circles` row, and the test plan count SHALL rise by the assertions this case adds.

### Requirement 14: Edit a business page

**User Story:** As an owner or manager of a business page, I want to edit its details, so that the page stays correct.

#### Acceptance Criteria

1. WHILE the Acting_Profile is a Business_Profile, THE Business_Edit_Screen SHALL show the Business_Fields of the Acting_Profile pre filled.
2. IF the Acting_Profile is not a Business_Profile, THEN THE Business_Edit_Screen SHALL redirect to `/home`.
3. WHEN the owner or manager saves valid Business_Fields, THE Server_Action SHALL update the `profiles` row whose id is the Acting_Profile id and SHALL insert or update its `business_details` category, under the existing `acts_as` policies.
4. IF an update affects no row, THEN THE App SHALL show `error.generic`.
5. THE Business_Edit_Screen SHALL apply the validation and error messages of Requirement 12 criteria 2, 8 to 10 and 13.
6. THE Business_Edit_Screen SHALL allow the handle to be changed.
7. WHEN the owner or manager submits a changed handle, THE Business_Edit_Screen SHALL show the Handle_Change_Dialog with a translated warning that shared links to the old handle stop working.
8. THE Server_Action SHALL save a changed handle only after the owner or manager explicitly confirms the Handle_Change_Dialog.
9. IF the owner or manager cancels the Handle_Change_Dialog, THEN THE App SHALL save nothing and keep the form as entered.
10. THE Business_Edit_Screen SHALL offer no opening hours, phone, website, address, photo, manager or delete controls; opening hours wait for a later polish spec (decision c).

### Requirement 15: Edit a person profile

**User Story:** As a person, I want to edit my display name, bio and "what I do" tags, so that my page and the directory describe me correctly.

#### Acceptance Criteria

1. WHILE the Acting_Profile is a Person_Profile, THE Person_Edit_Screen SHALL show the Person_Fields of the Acting_Profile pre filled, with native form controls and translated labels.
2. THE Person_Edit_Screen SHALL present the "what I do" tags as one text field in which tags are separated by commas.
3. IF the Acting_Profile is a Business_Profile, THEN THE Person_Edit_Screen SHALL redirect to the Business_Edit_Screen.
4. THE Zod schema for the Person_Fields SHALL use `displayNameSchema` from `src/features/onboarding/schema.ts`, trim the bio, accept a bio of at most 1000 characters, and store an empty bio as null.
5. THE Zod schema for the tags SHALL split the tag field on commas, trim and lowercase each tag, drop empty tags and duplicates in first seen order, and accept at most 20 tags of 1 to 40 characters each, matching the Tag_Rule.
6. WHEN the person saves, THE Server_Action SHALL validate the Person_Fields with the Zod schema on the server before calling the Database.
7. WHEN the Person_Fields are valid, THE Server_Action SHALL update only `display_name`, `bio` and `what_i_do` of the `profiles` row whose id is the Acting_Profile id taken from the Acting_As_Helper, through the Server_Client, under the existing `profiles_authenticated_update` policy (`acts_as`).
8. THE Server_Action SHALL ignore any profile id sent by the browser.
9. IF the update affects no row, THEN THE App SHALL show `error.generic`.
10. IF the Database rejects the write with `23514` on `profiles_display_name_length` or `profiles_bio_length`, THEN THE App SHALL show a translated length message on that field.
11. IF the Database rejects the write with `23514` on `profiles_what_i_do_valid`, THEN THE App SHALL show a translated message on the tag field that states the Tag_Rule.
12. IF the Database rejects the write with any other error, THEN THE App SHALL show `error.generic`.
13. WHEN the save succeeds, THE App SHALL show the saved Person_Fields and a link to the Acting_Profile's Public_Profile_Page.
14. THE Person_Edit_Screen SHALL offer no handle, photo, city, country, dot colour, theme or delete controls; a handle change for a Person_Profile is out of scope for this spec.

### Area 5: English and Swahili

### Requirement 16: Translations

**User Story:** As a Kenyan user, I want every new screen in English and Swahili, so that I can use Pavio in my language.

#### Acceptance Criteria

1. THE App SHALL read every new interface string through `t()` with a flat quoted key present in both `en.ts` and `sw.ts`, including every string of the Person_Edit_Screen and every new Error_Map key.
2. THE String_Catalogue SHALL keep identical key sets in `en.ts` and `sw.ts` after every change; this criterion is met whenever the key sets are identical, whether the parity hook or the existing unit test performed the check.
3. THE Swahili strings SHALL be natural Swahili written for Kenyan readers, not word by word translations.
4. THE pull request SHALL list every new Swahili string with its key and English text for Dominic's review.
5. THE second native speaker check of `docs/LEGAL.md` SHALL remain open and SHALL cover the new strings.
6. THE String_Catalogue SHALL hold the key `business.error.limitReached` in `en.ts` and `sw.ts`, with the English text "You can manage up to 10 business pages." and a natural Swahili equivalent, and THE Error_Map SHALL return that key for `PT422 business.limit_reached`.

### Area 6: Security, privacy and migrations

### Requirement 17: Input, secrets and caching

**User Story:** As Dominic, I want every new screen to keep the security baseline of Spec 01, so that this spec adds features without adding risk.

#### Acceptance Criteria

1. THE App SHALL perform every write of this spec in a Server_Action that validates its input with Zod on the server, including handles, Private_Names, Member_Labels, Business_Fields, Person_Fields, profile ids, Circle ids and relationship ids.
2. THE App SHALL show users only String_Catalogue messages for errors, and SHALL log unexpected errors by error name only.
3. THE App SHALL add no `NEXT_PUBLIC_` environment variable.
4. THE App SHALL use the Supabase secret key only in `src/lib/supabase/admin.ts` and `supabase/seed/`, and no file added by this spec SHALL import `admin.ts`.
5. THE App SHALL serve the Requests_Screen, the Circles_Screen, the Circle_Detail_Screen, the Business_Create_Screen, the Business_Edit_Screen and the Person_Edit_Screen with `Cache-Control: private, no-store`.
6. THE Service_Worker SHALL answer no request for `/connections`, `/circles`, `/business` or `/edit` from a cache.
7. THE Database SHALL decide every access in this spec; any check in the App is for routing and messages only.

### Requirement 18: Migrations and reserved handles

**User Story:** As Dominic, I want every new top level route reserved and every migration approved and proven, so that no user can claim a handle that collides with a screen and the database never moves without my say.

#### Acceptance Criteria

1. THE developer SHALL add one migration that inserts `connections` and `business` into Reserved_Handles; `circles` and `edit` are already reserved by `20261125195133_create_lookup_tables.sql`.
2. THE developer SHALL apply each migration of this spec with the Migration_Workflow of `supabase.md`: `apply_migration`, `supabase migration fetch --yes`, advisors, type regeneration.
3. THE `01_schema.test.sql` exact set check SHALL list 33 words, and its description SHALL name the new words.
4. THE `17_terms_acceptances.test.sql` file SHALL check that each of `connections` and `business` is rejected with `PT422 profile.handle_reserved`, and its plan count SHALL rise by 2.
5. THE Route_Coverage_Test SHALL pass with the new top level folders in `src/app`, including `edit`.
6. IF the design adds any other top level route, THEN THE reserved handles migration SHALL reserve it.
7. THE developer SHALL describe the Create_Business_Migration (Requirement 13) to Dominic, with its signature, checks, grants and pgTAP file, and SHALL apply the Create_Business_Migration only after Dominic approves that migration.
8. IF the design finds a gap that needs any migration other than the reserved handles migration, the Create_Business_Migration and the Insert_Policy_Migration, THEN THE developer SHALL describe the gap to Dominic.
9. IF a migration other than the reserved handles migration is proposed, THEN THE developer SHALL wait for Dominic's approval of that one migration before applying that migration; one approval covers one migration only.
10. IF Dominic approves a migration for a gap, THEN THE developer SHALL add a pgTAP test for that migration.
11. WHEN the reserved handles migration has been applied and before the Create_Business_Migration has been applied, THE security advisor SHALL show the Advisor_Baseline and nothing new.
12. WHEN the Create_Business_Migration has been applied, THE security advisor SHALL show the New_Advisor_Baseline and nothing new.
13. WHEN the Create_Business_Migration has been applied, THE developer SHALL record the New_Advisor_Baseline and the reason for the extra warning in `docs/DATABASE.md` and `docs/SECURITY.md`.
14. WHEN the Create_Business_Migration has been applied, THE developer SHALL replace the count of 27 `authenticated` function warnings with 28 in every place that states the "When a task is done" baseline, including `AGENTS.md`.
15. THE developer SHALL apply the Create_Business_Migration before the Insert_Policy_Migration, so that a supported way to create a Business_Profile exists before the Direct_Insert_Path closes.
16. THE developer SHALL describe the Insert_Policy_Migration to Dominic, with its new `with check` expression, the pgTAP checks of Requirement 19.4, 19.5, 19.9 and 19.10 and the test changes of Requirement 19.6, and SHALL apply the Insert_Policy_Migration only after Dominic approves that migration, separately from the approval of the Create_Business_Migration.
17. WHEN the Insert_Policy_Migration has been applied, THE security advisor SHALL show the New_Advisor_Baseline and nothing new.

### Requirement 19: Close the direct insert path for business profiles

**User Story:** As Dominic, I want a signed in user to be unable to insert a business profile directly, so that decision i has no bypass and the Create_Business_Function is the only way to create a business (decision j).

#### Acceptance Criteria

1. THE developer SHALL add the Insert_Policy_Migration, which alters `profiles_authenticated_insert` to `with check ((select auth.uid()) is not null and type = 'person')`, so that the `authenticated` role may insert only rows of type `person`.
2. THE Insert_Policy_Migration SHALL change no policy other than `profiles_authenticated_insert`, and no grant, trigger or function; the `business_details` policies stay as they are.
3. WHEN the Insert_Policy_Migration has been applied, THE Create_Business_Function SHALL be the only path by which the `authenticated` role creates a Business_Profile.
4. THE pgTAP_Suite SHALL check that a direct insert into `public.profiles` of a row with type `business` by the `authenticated` role is refused with `42501`, and that no profile with that handle exists afterwards.
5. THE pgTAP_Suite SHALL check that a Person_Profile insert by the `authenticated` role, for a login without a Person_Profile, still succeeds after the Insert_Policy_Migration.
6. THE developer SHALL change the two business setup steps in `supabase/tests/04_business_managers.test.sql` that run as `authenticated`, the creation of `olivia_cafe` and the creation and deletion of `temp_biz` for the deferred owner check, to call the Create_Business_Function in place of a direct insert, and SHALL keep every assertion of that file unchanged (decided).
7. THE Create_Business_Function pgTAP file of Requirement 13 SHALL pass unchanged after the Insert_Policy_Migration.
8. WHEN the Insert_Policy_Migration has been applied, THE developer SHALL run the touched pgTAP files and the advisors, and the security advisor SHALL show the New_Advisor_Baseline and nothing new.
9. THE pgTAP_Suite SHALL check that an update by the `authenticated` role that sets `type` to `business` on a Person_Profile the login owns is rejected by the Immutable_Fields_Guard with `PT422` and message `profile.immutable`, so that closing the insert path leaves no update bypass.
10. THE pgTAP_Suite SHALL check that the Person_Profile of criterion 9 still has type `person` after the rejected update.
11. THE developer SHALL add no migration for criteria 9 and 10, because the Immutable_Fields_Guard already exists in `20261125211353_create_profiles_and_acts_as.sql` and has never been replaced.
12. WHEN `supabase/tests/04_business_managers.test.sql` creates `olivia_cafe` through the Create_Business_Function, THE developer SHALL follow that call with one plain setup statement, `delete from public.business_details` for that profile, so that the later assertion in which Mark inserts `business_details` for `olivia_cafe` runs unchanged (decided; the statement adds no assertion and no plan change).
13. THE `temp_biz` step of `04_business_managers.test.sql` SHALL use the Create_Business_Function and SHALL need no other change, because the deferred owner check it proves does not depend on how the profile is inserted (decided).
14. THE developer SHALL change `supabase/tests/02_security_definer.test.sql` for the Create_Business_Function: the list of public `security definer` functions grows from 28 to 29 names, with `create_business` added and the description text changed to 29, and the list of `security definer` functions executable by `authenticated` grows from 27 to 28 names, with `create_business` added; the plan count of 60 stays the same.

### Area 7: Tests and verification

### Requirement 20: Tests

**User Story:** As Dominic, I want each part of this spec proven by tests, so that the demo works and later specs can build on it.

#### Acceptance Criteria

1. THE Unit_Suite SHALL test the Zod schemas for Private_Names, Member_Labels, uuids and Business_Fields with valid and invalid examples, including blank, 50 and 51 character values.
2. THE Unit_Suite SHALL test the Zod schema for the Person_Fields with valid and invalid examples, including a blank display name, 80 and 81 character display names, 1000 and 1001 character bios, tags with mixed case and surrounding spaces, empty tags between commas, duplicate tags, 20 and 21 tags, and 40 and 41 character tags.
3. THE Unit_Suite SHALL test that the Error_Map returns the expected key for every error code and message listed in Requirements 3, 6, 8, 9, 11, 12, 13 and 15, and `error.generic` for an unknown error.
4. THE Unit_Suite SHALL test the Button_Decision_Function for every criterion of Requirement 2, including each `none` case and the declined cases in both directions.
5. THE Unit_Suite SHALL test the Member_Label pre fill rule of Requirement 8 criteria 3 and 4 and the label function of Requirement 8 criterion 9.
6. THE pgTAP_Suite SHALL test only the migrations this spec adds and these test files: `18_create_business.test.sql`, `19_profiles_insert_policy.test.sql`, `20_circle_silence.test.sql` (new), and `01_schema.test.sql`, `02_security_definer.test.sql`, `04_business_managers.test.sql`, `17_terms_acceptances.test.sql` (edited, Requirements 18 and 19).
7. THE developer SHALL run the whole Property_Suite at no point in this spec, including after each task.
8. WHEN all tasks are done and before the pull request is opened, THE developer SHALL run once each of these seven Property_Suite files: `relationships.property.test.ts`, `circle-access.property.test.ts`, `circle-privacy.property.test.ts`, `visibility.property.test.ts`, `search.property.test.ts`, `story-label.property.test.ts` and `status-replacement.regression.test.ts`, all in `tests/property/`, in groups, because the Insert_Policy_Migration changes an RLS policy.
9. IF a Property_Suite file of criterion 8 times out, THEN THE developer SHALL run that file alone again and SHALL record the clean result in the pull request.
10. IF a Property_Suite file of criterion 8 fails, THEN THE developer SHALL fix the cause, never weaken the test, and run that file again before the pull request is opened.
11. THE Unit_Suite SHALL test that the Error_Map maps `PT422 business.limit_reached` to `business.error.limitReached`.
12. THE E2E_Suite SHALL check that `/amina` and `/kahawacorner` from the seed render their Public_Profile_Page.
13. THE E2E_Suite SHALL check that a missing handle, a handle with an invalid format and a reserved word give the same Not_Found_Page and status.
14. THE E2E_Suite SHALL check that a Signed_Out_Visitor sees "Sign in to connect" on a Public_Profile_Page and that its link carries `next=/<handle>`.
15. THE E2E_Suite SHALL check that `/connections`, `/circles`, `/circles/<uuid>`, `/business/new`, `/business/edit` and `/edit` redirect a Signed_Out_Visitor to `/sign-in?next=<path>`.
16. WHERE a seeded demo login can be used without exposing a secret, THE E2E_Suite SHALL cover a signed in connect and accept flow.
17. IF no seeded demo login can be used without exposing a secret, THEN THE developer SHALL skip the signed in connect and accept E2E test and record the reason in `DEVLOG.md` and the pull request (decided: the test is skipped, because seeded logins use email sign in links and no login can be made without a secret key outside `supabase/seed/`).
18. WHEN the spec is finished, THE developer SHALL run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the touched pgTAP files and the advisors, and all SHALL pass with the New_Advisor_Baseline.

### Area 8: Documents, reviews and pull request

### Requirement 21: Documents and delivery

**User Story:** As Dominic, I want the docs current and the work delivered as one readable pull request, so that I can review and merge it with confidence.

#### Acceptance Criteria

1. THE developer SHALL update `PROGRESS.md` and `DEVLOG.md` after each task, `docs/ARCHITECTURE.md` and `docs/SECURITY.md` for the new routes, `docs/DATABASE.md` for the reserved handles migration and the Create_Business_Function, and `AGENTS.md` when a command or the advisor baseline changes (Requirement 18.14).
2. THE developer SHALL write `docs/decisions/009-relationship-button.md`, a decision record for the Create_Business_Function (decision g2), and a decision record for any other meaningful choice made in the design.
3. WHEN all tasks are done, THE developer SHALL run the privacy-reviewer, the security-reviewer and the design-reviewer, and fix every Critical and High finding.
4. THE design review SHALL cover the Public_Profile_Page in every Button_State, the Requests_Screen, the Circles_Screen, the Circle_Detail_Screen, the Business_Create_Screen and the Person_Edit_Screen, in light and dark mode, at 360 px and 1440 px.
5. THE developer SHALL commit in atomic Conventional Commits on `spec/02-connections-circles`, push after each task, open the pull request with the `git.md` headings, and stop for Dominic to merge.
6. IF a step needs Dominic's accounts or decisions, THEN THE developer SHALL stop at the first such step, before doing any later step.
7. IF a step needs Dominic's accounts or decisions, THEN THE developer SHALL list what Dominic must do as numbered steps.

### Requirement 22: Known gaps for later specs

**User Story:** As Dominic, I want gaps this spec does not close written down, so that a later spec picks them up.

#### Acceptance Criteria

1. THE developer SHALL add to `docs/future-features.md` an entry stating that a business owner cannot remove or block a Follower, because only the Follower can end a Follow (Spec 00 Req 8.14), as a gap for a later spec.
2. THE App SHALL build no remove follower or block action in this spec.


## Decisions

Dominic answered every open question below. The requirements above follow these answers.

a. **Index public profiles.** Every Public_Profile_Page is `noindex` and is not in the sitemap (Req 1.12).

b. **Profile photos.** The Initials_Avatar on the dot colour now; photo upload in a later spec (Req 1.10). `profiles.avatar_path` and the `public-media` bucket stay unused in this spec.

c. **Opening hours.** Not on the business screens in this spec; left for a later polish spec. Phone, website and address also wait (Req 14.10). `business_details.opening_hours` and its validator stay unused.

d. **All followers in the UI.** All followers is the existing `circles` row with `is_all_followers = true`, Private_Name `all followers`, one per business (`circles_all_followers_uq`), created by `private.profiles_after_insert`, with membership computed from current follows. It is shown first as a fixed entry with a translated name and the follower count. Only the Member_Label_Switch and the Member_Label are editable; there is no rename, delete or adding members (Req 11). The label is pre filled with the translated name in the Interface_Language (Req 11.5).

e. **Signed in without a finished profile.** The Relationship_Button links to `/onboarding?next=/<handle>` (Req 2.3, 2.14, 2.20). Every profile row is public today, so no page in this spec is partly hidden from a signed in person; when content arrives, `can_view` decides what they see.

f. **Route.** Profiles live at `/[handle]`, as Spec 01 and the reserved handles already assume. `/@[handle]` would need a rewrite in `src/proxy.ts`, because a folder that starts with `@` is a parallel route slot.

g. **Business creation is one atomic database function (g2, replaces g1).** The earlier choice (g1) kept two writes from the App, `profiles` then `business_details`, with a finish setup and retry path when the second write failed. It is replaced by the Create_Business_Function (Req 13), which checks the acting profile with `acts_as`, requires it to be a Person_Profile, and creates the profile, the `business_details` row, the Owner_Manager_Row (through `private.profiles_after_insert`) and the All_Followers_Circle in one transaction. Creation either fully succeeds or fully fails with a translated message (Req 12.5). The finish setup and retry path is removed. Reason: decision i cannot be enforced by an insert policy, because `profiles_authenticated_insert` sees only `auth.uid()`, not the profile being acted as; a function that takes the acting profile and checks it with `acts_as` can. The function is the Create_Business_Migration, approved on its own under Req 18.7, and moves the security advisor from 27 to 28 `authenticated` function warnings (Req 18.12 to 18.14).

h. **Location.** Business location is `profiles.city` only. `profiles.country` and `business_details.address` are not on the business screens.

i. **Who may create a business.** A business may be created only while acting as your own Person_Profile (Spec 00 Req 6.7). The Create_Business_Function is the real control: it raises `PT403 acting.not_allowed` when the login does not control the acting profile and `PT403 business.must_act_as_person` when the acting profile is a Business_Profile (Req 13.4, 13.5). The Server_Action still validates input with Zod and passes the acting profile id from the Acting_As_Helper (Req 12.3, 12.4). The Business_Create_Screen still shows a translated message and offers to switch back to the Person_Profile while acting as a business (Req 12.15, 12.16). The Direct_Insert_Path is closed by decision j (Req 19).

j. **Close the direct insert path (answered: close it).** Today `profiles_authenticated_insert` (migration `20261125211353`, altered by `20261125211434`) lets any login that has a Person_Profile insert a Business_Profile directly, whatever profile it acts as, which is the only way around decision i once the Create_Business_Function exists. Dominic chose to close it in this spec with the Insert_Policy_Migration, a second migration applied after the Create_Business_Migration, that alters the policy to `with check ((select auth.uid()) is not null and type = 'person')` (Req 19.1). The Create_Business_Function becomes the only API path for creating a business (Req 13.12, 19.3). Each of the two migrations is described to Dominic and applied only after its own approval (Req 18.7, 18.15, 18.16). The Immutable_Fields_Guard already stops an update from turning a Person_Profile into a Business_Profile; a pgTAP check proves it (Req 19.9, 19.10). Impact, from a search of `supabase/seed/`, `supabase/tests/*.sql`, `tests/property/` and `src/`:
- `supabase/tests/04_business_managers.test.sql` has the only two direct business inserts that run as `authenticated`: line 80 creates `olivia_cafe` (about 25 later assertions in lines 69 to 150 depend on it), and lines 156 to 160 create and delete `temp_biz` for the deferred owner check. Both steps switch to the Create_Business_Function with the assertions unchanged (Req 19.6). The `business_details` inserts as `authenticated` in that file (lines 411 to 500) are unaffected.
- Not affected: the other pgTAP files (`03`, `05` to `17`) insert businesses as `postgres`; the seed (`supabase/seed/seed.ts` lines 110 and 124) writes as the database owner; the property harness (`tests/property/arbitraries.ts` lines 539 to 570) inserts as the test owner before `set local role`; the only profile insert in `src/` (`src/features/onboarding/actions.ts` line 47) creates a Person_Profile; no E2E test creates a business.
- Because an RLS policy changes, seven Property_Suite files run once before the pull request, in groups, with a timed out file re run alone; the whole Property_Suite is not run after every task (Req 20.7 to 20.10).
- Trade off: every future way of creating a business (an import tool, an admin screen) must go through the Create_Business_Function or the secret key.

k. **Cap on business pages (answered: cap at 10).** One login may control at most 10 Business_Profiles. The Create_Business_Function raises `PT422 business.limit_reached` when the login already controls 10 (Req 13.21, 13.22), after the `acts_as` and Person_Profile checks and before any insert. The count uses `private.controls` semantics: every business with a `profile_managers` row for the login in any role, owner or manager, the same set as `public.my_profile_ids()`. The Error_Map and both string files get `business.error.limitReached` (Req 12.17, 16.6). One pgTAP case proves the 10th is allowed and the 11th is refused (Req 13.23).

l. **Test file decisions (answered).** (1) `04_business_managers.test.sql` gets a plain `delete from public.business_details` after the `olivia_cafe` creation and Mark's assertion stays unchanged (Req 19.12). (2) `temp_biz` stays meaningful with the Create_Business_Function and needs no other change (Req 19.13). (3) `02_security_definer.test.sql` changes for the new counts and joins the pgTAP file list (Req 19.14, 20.6). (4) `20_circle_silence.test.sql` is kept and named (Req 10.5, 20.6). (5) All seven Property_Suite files run once, in groups (Req 20.8 to 20.10). (6) No signed in E2E test; the skip and its reason are recorded (Req 20.17).

## Conflicts found between documents

These remain as notes. Items resolved by the decisions above say so.

1. **No connections placeholder exists.** The request says the navigation placeholder for connections becomes a link, but the App_Shell `NAV` list holds only `nav.edit`, `nav.circles`, `nav.notifications` and `nav.search`. Resolved: a new Connections link is added, `nav.circles` becomes a link to the Circles_Screen, `nav.edit` becomes a link to the Person_Edit_Screen, and `nav.notifications` and `nav.search` stay placeholders (Req 5.1 to 5.4).
2. **A business follows nobody.** The request lists "who it follows" for a business, but a Follow is always person to business (Spec 00 Req 8.8, `relationship.follow_shape`). Default: businesses see connections and followers; persons see connections and who they follow (Req 4.3, 4.4).
3. **No hidden profile state.** The request asks that an existing but hidden handle looks like a missing one. `profiles_anon_select` and `profiles_authenticated_select` use `true`, so every profile is readable. Req 1.5 keeps the rule for later, and the e2e test compares a missing handle with an invalid and a reserved one.
4. **Business creation was two writes.** Resolved by decision g2: one atomic Create_Business_Function, with no finish setup or retry path (Req 12.4, 12.5, 13).
5. **Location.** Resolved by decision h.
6. **Who may create a business.** Resolved by decisions i and j: the Create_Business_Function enforces it in the Database, and the Insert_Policy_Migration closes the Direct_Insert_Path (Req 19).
7. **Changing a business handle.** The update grant includes `handle`, but a new handle breaks every shared link and design D-6 says handles are never rewritten by the Database. Resolved: the handle can be changed only after the owner or manager confirms the Handle_Change_Dialog (Req 14.6 to 14.9).
8. **Followers cannot be removed by a business.** Only the Follower can end a Follow (Spec 00 Req 8.14). Default: the followers list has no remove action (Req 4.3). The gap is recorded in `docs/future-features.md` for a later spec (Req 22).
9. **Person page fields had no editor.** Resolved: the Person_Edit_Screen at `/edit` edits the display name, bio and "what I do" tags of the acting Person_Profile (Req 15). `edit` was already reserved, so the reserved handle count stays at 33.
10. **Notifications already exist in the Database.** `private.relationships_after_insert` and `relationships_after_update` write `connection_request`, `new_follower` and `connection_accepted` notifications. This spec shows no notifications screen and adds none. No circle action writes a notification, which matches Req 10.
