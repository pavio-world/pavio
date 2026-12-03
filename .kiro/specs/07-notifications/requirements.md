# Requirements Document

## Introduction

Spec 07 gives Pavio its notifications screens. Notifications are why people come back, because Pavio has no feed. The Database side is finished (Spec 00 Requirements 15 and 16): the `notifications` table, six types, the triggers and functions that create them, `record_profile_view` and the weekly search summary job. This spec adds the screen, the read state, the unread count in the shell, and the call that records a profile view. Nothing in the App calls `record_profile_view` today, so "who viewed you" never happens. This spec fixes that.

The six types are `connection_request`, `connection_accepted`, `new_follower`, `vouch_received`, `profile_viewed` and `weekly_search_appearances`. This spec adds no type.

This spec builds no email, web push or SMS, no realtime or polling, no stories, no new home page, no five button bottom bar, no AI features, groups, chat or Last.fm. It adds no database migration unless a real gap is found, and then only after Dominic approves. It contains no property based tests: every invariant below is checked by example based Vitest tests.

Done means: Brian opens Amina's page and sends a connection request. Amina sees an unread count, opens Notifications, sees that Brian viewed her page and asked to connect, accepts, and Brian sees that she accepted. A follow of the cafe appears only when acting as the cafe. A vouch appears with no vouch text. A weekly search summary reads correctly in English and Swahili. Reading marks items read and the count drops. Nobody can read or change another profile's notifications. The View as preview records nothing. The type check, tests, and the privacy, security and design reviews pass.

Deadline: 4 December 2026, 2:00 pm Pacific (1:00 am 5 December, Nairobi). The spec is kept small. Requirement 22 lists what is cut first.

Sources of truth, in order: `.kiro/steering/product.md` and `privacy.md`, the other steering files, `AGENTS.md`, `docs/`, Spec 00 Requirements 15 and 16, the migrations `create_notifications`, `create_relationships`, `create_content_functions`, `create_profile_views`, `create_search` and `schedule_weekly_search_summary`, the pgTAP file `12_signals.test.sql`, and the Spec 01 to 06 requirements and design. The authoritative brief is `docs/kiro-prompts/07-notifications.md`. The first task creates the branch `spec/07-notifications` from an up to date `main`. Spec 06 must be merged into `main` first (Requirement 21).

The requirements are grouped by the six areas of the brief, followed by tests, documents, things only Dominic can do, reviews and the pull request, the cut list, and the open questions. A criterion that depends on an open question names it, for example "(open question 1)". A question marked Decided states its final behaviour in the criteria. A question not marked Decided uses the recommended answer until Dominic decides.

## Facts verified in the repository

1. **The table.** `notifications` holds `recipient_profile_id`, `type`, optional `actor_profile_id` (cascade delete), optional `reference_id` (no foreign key), `data jsonb`, `read_at` and `created_at`. An index on `(recipient_profile_id, created_at desc)` serves the list.
2. **Grants and RLS.** `authenticated` has `select` and `update (read_at)` only. The select and update policies use `acts_as(recipient_profile_id)`, so a login sees the rows of every profile it manages. No insert or delete grant exists. `anon` has nothing.
3. **Creation.** `private.notify` is the only insert path. `data` receives `actor_handle`, `actor_display_name` and `actor_type` from the actor profile at creation time (a snapshot), plus the extra fields for the weekly type. Triggers create `connection_request` and `new_follower` on relationship insert, `connection_accepted` on accept (for the requester, actor is the target), `vouch_received` on vouch insert (actor is the author, no body in `data`), and `profile_viewed` on a new `profile_views` row.
4. **Profile views.** `record_profile_view(p_viewer, p_viewed)` is executable by `authenticated` only. It raises `PT403` `acting.not_allowed` if the caller does not act as the viewer, and `PT422` `profile_view.own_page` if the viewer is the viewed profile or the login manages the viewed profile. It keeps one row per viewer, page and Nairobi day, and a repeat inserts nothing and notifies nobody.
5. **Weekly summary.** `private.send_weekly_search_summaries()` inserts one `weekly_search_appearances` row per profile with a positive total, with `data` `count`, `week_start` and `week_end` (Nairobi dates) and no actor. A unique index on recipient and `week_start` prevents a second row in the same week. The `pg_cron` job `pavio-weekly-search-summary` runs Monday 05:00 UTC.
6. **No dedupe for relationships.** The two relationship triggers call `private.notify` on every insert, so a follow, unfollow and follow again, or a request, cancel and request again, creates a new notification each time (open question 8).
7. **The shell.** `src/app/(app)/layout.tsx` lists `nav.notifications` in the `MORE` array without an `href`, so it renders as a "coming later" placeholder. The main `NAV` row holds Connections, Circles, Vouches and Search. Links use `prefetch={false}` and `min-h-11`.
8. **Helpers.** `getActingContext()` in `src/features/acting-as/helper.ts` returns the managed profiles and the Acting_Profile. `getCardProfiles` in `src/features/profiles/card-profiles.ts` returns current public card fields. The relationship Server_Actions `sendRequest`, `respond` and `removeRelationship` are in `src/features/relationships/actions.ts`.
9. **The View as silence test** (`src/features/view-as/silence.test.ts`) forbids the names `record_profile_view` and `notifications` in the View as code. It must keep passing.
10. **Public pages.** `src/app/(public)/[handle]/page.tsx` is the profile page. `src/app/(public)/p/[id]` is the post page (Spec 06). `notifications` is expected to be a reserved handle already; this is confirmed in the design.
11. **Docs.** `docs/LEGAL.md` row 27 lists profile views and notifications as personal data, and row 64 records the retention gap as "Gap. Not decided". `docs/future-features.md` is where email, push, browse without being seen and retention are recorded.

## Glossary

- **App**: the Next.js application under `src/`. **Database**: the hosted Supabase Postgres project `pavio`.
- **Signed_Out_Visitor**, **Signed_In_User**, **Onboarded_User**, **Acting_Profile**, **Server_Client**, **Public_Profile_Page**, **Server_Action**, **Silence_Test**: as in Specs 02 to 06. The Acting_As_Helper is `getActingContext()`.
- **Notification**: a row of `public.notifications`. **Notification_Type**: one of the six types above.
- **Known_Type**: one of the six Notification_Types. A Notification whose type is not a Known_Type is an **Unknown_Type** Notification.
- **Actor**: the profile named by `actor_profile_id`. **Recipient**: the profile named by `recipient_profile_id`.
- **Notifications_Screen**: the `(app)` route `/notifications`.
- **Notification_Row**: one Notification as shown on the Notifications_Screen.
- **Notification_View_Model**: the pure function that turns a Notification and the current Actor card into the text key, text values, link and unread flag of a Notification_Row.
- **Actor_Snapshot**: `actor_handle`, `actor_display_name` and `actor_type` in `data`, taken when the Notification was created.
- **Unread_Count**: the number of the Acting_Profile's unread Notifications of a Known_Type, that is those with `read_at` null.
- **Count_Badge**: the display of the Unread_Count in the shell, capped at "9+".
- **Mark_Read_Action**: a Server_Action that sets `read_at` on Notifications of the Acting_Profile.
- **Profile_View_Recorder**: the code path that calls `record_profile_view` for a visit to a Public_Profile_Page.
- **Preview**: the View as route and its components.
- **Prefetch_Request**: a request carrying the `Next-Router-Prefetch` header or a `Purpose: prefetch` header.
- **Recorded_View**: a visit by an Onboarded_User to a Public_Profile_Page of an existing handle, where the page is not owned by the Acting_Profile or by any profile the login manages, the request is not a Prefetch_Request, and the visit is not the Preview. A view is recorded when and only when a Recorded_View happens.
- **Cursor**: the pair of `created_at` and `id` of the last Notification_Row on a page, carried in the link to the next older page.
- **Weekly_Summary**: a Notification of type `weekly_search_appearances`.
- **Page_Size**: the fixed number of Notification_Rows per page, 20 unless the design says otherwise.
- **Nairobi_Time**: the `Africa/Nairobi` time zone.
- **Error_Map**: `mapDbError` in `src/lib/supabase/errors.ts`.
- **Unread_Marker**: a visible mark on an unread Notification_Row that does not rely on colour alone (a text label, a dot with a visually hidden label, or both).

## Requirements

### Area 1: The notifications screen

### Requirement 1: Show the Acting_Profile's notifications

**User Story:** As a person or business owner, I want one screen listing what happened to the profile I am acting as, so that I have a reason to come back.

#### Acceptance Criteria

1. THE App SHALL provide the Notifications_Screen at `/notifications` inside the `(app)` route group.
2. WHEN a Signed_In_User opens the Notifications_Screen, THE App SHALL read the Acting_Profile from the Acting_As_Helper and SHALL list only Notifications whose `recipient_profile_id` equals the Acting_Profile id.
3. THE App SHALL filter every notification read and every notification update by the Acting_Profile id, in addition to the Row Level Security policy that allows every profile the login manages.
4. THE App SHALL order Notifications by `created_at` descending, with `id` descending as a tie break.
5. THE App SHALL show at most Page_Size Notification_Rows per request.
6. WHEN more Notifications of a Known_Type exist beyond the current page, THE Notifications_Screen SHALL show an "Older" link that carries the Cursor of the last Notification_Row shown and that works without client JavaScript (open question 9).
7. WHEN the Acting_Profile has no Notifications, THE Notifications_Screen SHALL show a translated empty state.
8. WHILE the Notifications_Screen data is loading, THE App SHALL show a translated loading state.
9. IF reading Notifications fails, THEN THE Notifications_Screen SHALL show a translated error state that names no database detail and SHALL log only an error name or code.
10. WHEN a Signed_Out_Visitor requests `/notifications`, THE App SHALL redirect to the sign in page.
11. WHEN the Acting_Profile changes through the profile switcher, THE Notifications_Screen SHALL show the Notifications of the newly acting profile and SHALL show nothing from the previous one.
12. WHEN a request carries a valid Cursor, THE App SHALL return the Notifications that come after that Cursor in the order `created_at` descending then `id` descending, so that no Notification is repeated or skipped between pages (open question 9).
13. IF the Cursor is missing a part, is not a valid timestamp and uuid pair, or is otherwise malformed, THEN THE Notifications_Screen SHALL show the first page and SHALL show no error (open question 9).

### Requirement 2: Build each row from type and actor in the App

**User Story:** As a recipient, I want each notification to read as one clear sentence in my language, so that I understand it at a glance.

#### Acceptance Criteria

1. THE Notification_View_Model SHALL produce, for each Notification_Type, one translated sentence built from the type and the Actor name.
2. THE App SHALL show no text stored in the Database as a ready made message.
3. THE Notification_Row SHALL show the Actor as an initials avatar and the Actor name, the sentence, the date or relative time in Nairobi_Time, and the Unread_Marker when `read_at` is null.
4. THE App SHALL format dates and relative times in Nairobi_Time, so that a Notification created at 23:30 UTC on one day shows the next Nairobi calendar day.
5. WHEN the current public profile of the Actor can be read, THE Notification_View_Model SHALL use the current handle, display name and profile type of the Actor, taken from the same source as `getCardProfiles` (open question 10).
6. IF the current public profile of the Actor cannot be read, THEN THE Notification_View_Model SHALL fall back to the Actor_Snapshot in `data`.
7. IF the Actor of a Notification cannot be resolved from the current profile or from a usable Actor_Snapshot, THEN THE Notification_View_Model SHALL produce a neutral row with a translated neutral name and no link, and SHALL NOT reveal that anything was hidden or deleted.
8. IF the Notification_Type is an Unknown_Type, THEN THE Notification_View_Model SHALL return nothing for it and THE Notifications_Screen SHALL leave it out of the list, and SHALL NOT reveal that anything was hidden or deleted.
9. IF `data` is missing, is not an object, or lacks a field a type needs, THEN THE Notification_View_Model SHALL still produce a valid row without throwing.
10. THE Notification_View_Model SHALL be a pure function that reads no database and no request.
11. THE Notification_View_Model SHALL treat the Weekly_Summary as a Notification with no Actor, and SHALL NOT apply the Actor resolution rule of criterion 7 to it.
12. THE App SHALL restrict the Notifications read for the list and the Notifications counted for the Unread_Count to the Known_Types, so that an Unknown_Type Notification appears in neither and the list and the count stay consistent.

### Requirement 3: Link each row to a target that exists

**User Story:** As a recipient, I want each notification to lead me to the right place, so that I can act on it.

#### Acceptance Criteria

1. THE Notification_Row for `connection_request` SHALL link to `/connections` (open question 2).
2. THE Notification_Row for `connection_accepted`, `new_follower` and `profile_viewed` SHALL link to the Actor's page.
3. THE Notification_Row for `vouch_received` SHALL link to the Received tab of `/vouches`.
4. THE Notification_Row for `weekly_search_appearances` SHALL link to the Acting_Profile's own page, or to `/search` when the Acting_Profile has no usable handle.
5. IF the link target no longer exists, THEN THE Notification_Row SHALL render without a link and THE Notifications_Screen SHALL NOT fail.
6. THE App SHALL render every link on the Notifications_Screen with `prefetch={false}`, so that prefetching a link neither loads the target nor marks anything read.
7. THE App SHALL give every link and button on the Notifications_Screen a touch target of at least 44 px.

### Requirement 4: Do not offer actions that cannot work

**User Story:** As a recipient, I want the screen to offer only actions that work, so that I do not hit errors on old requests.

#### Acceptance Criteria

1. WHERE inline answers are kept (open question 2, optional and the first item cut under Requirement 22), WHEN a `connection_request` Notification is shown, THE App SHALL read the current Relationship first and SHALL show Accept and Decline only while that Relationship exists, is pending, and targets the Acting_Profile.
2. WHERE inline answers are kept, WHEN Accept or Decline is chosen, THE App SHALL call the existing `respond` Server_Action from Spec 02 and SHALL NOT add a second write path.
3. IF the Relationship was cancelled, declined, accepted or removed, THEN THE Notification_Row SHALL show no Accept or Decline and SHALL show the plain sentence with its link.
4. IF `respond` returns an error, THEN THE Notifications_Screen SHALL show a translated message through the Error_Map and SHALL keep the row.
5. WHERE inline answers are cut (open question 2), THE `connection_request` row SHALL show no action button.
6. THE `connection_request` row SHALL link to `/connections` whether inline answers are kept or cut, and in every state of the Relationship (open question 2).

### Area 2: Read state and the unread count

### Requirement 5: Mark notifications as read

**User Story:** As a recipient, I want items to become read in a predictable way, so that the count means something.

#### Acceptance Criteria

1. THE Mark_Read_Action SHALL set `read_at` and nothing else, and SHALL run on the server through the Server_Client of the signed in user (no secret key).
2. THE Mark_Read_Action SHALL update only rows whose `recipient_profile_id` equals the Acting_Profile id and whose `read_at` is null.
3. THE Notifications_Screen SHALL provide a "Mark all as read" button that calls the Mark_Read_Action for every unread Notification of the Acting_Profile (open question 1).
4. THE Notifications_Screen SHALL NOT mark Notifications as read when the page is rendered, when a link is prefetched or when the screen is merely opened (open question 1).
5. WHEN a Notification_Row link is followed, THE App SHALL mark that one Notification read through a Server_Action that is the submit of a form, and SHALL then navigate to the link target, with no client JavaScript required (open question 1).
6. IF the Mark_Read_Action receives an id that is not a uuid, THEN THE Mark_Read_Action SHALL return a validation error and update nothing.
7. IF the Mark_Read_Action receives an id of a Notification that belongs to another profile, THEN THE Mark_Read_Action SHALL update nothing and SHALL return the same neutral result as for an id that does not exist.
8. WHEN the Mark_Read_Action succeeds, THE App SHALL revalidate the Notifications_Screen and the shell so that the Count_Badge shows the new Unread_Count.
9. IF the Mark_Read_Action fails, THEN THE App SHALL show a translated error and SHALL log only an error name or code.
10. THE App SHALL leave `read_at` unchanged on a Notification that is already read, so that marking twice is the same as marking once.
11. THE Mark_Read_Action for "Mark all as read" SHALL update only unread Notifications of a Known_Type and SHALL leave Unknown_Type Notifications unchanged.
12. THE App SHALL NOT mark a Notification read through a GET route (open question 1).

### Requirement 6: Show the unread count in the shell

**User Story:** As a recipient, I want to see that something is new before I open the screen, so that I come back.

#### Acceptance Criteria

1. THE `(app)` shell SHALL replace the "coming later" `nav.notifications` placeholder with a link to `/notifications` placed in the main navigation row, not inside the More menu.
2. THE shell SHALL compute the Unread_Count with one count query filtered by the Acting_Profile id, `read_at is null` and the Known_Types, run on the server, with no polling.
3. WHEN the Unread_Count is greater than zero, THE shell SHALL show the Count_Badge next to the link, capped at "9+" for counts above 9.
4. WHEN the Unread_Count is zero, THE shell SHALL show no Count_Badge.
5. THE Count_Badge SHALL have an accessible label that states the number in the interface language (for example "3 unread"), and the capped display SHALL be labelled "more than 9 unread".
6. THE shell SHALL keep the header usable at 360 px width, with the link and the other navigation items at least 44 px high.
7. THE App SHALL refresh the Unread_Count on a full page load and after every Mark_Read_Action and relationship Server_Action, through `revalidatePath` of the `(app)` layout (open question 5).
8. THE App SHALL accept a stale Count_Badge after a client side navigation that does not render the layout again, and SHALL trigger revalidation only on a full page load and on an explicit Mark_Read_Action or relationship Server_Action (open question 5).
9. THE design document SHALL state where the Count_Badge does not refresh (open question 5).
10. IF the count query fails, THEN THE shell SHALL show the link without a Count_Badge and SHALL NOT fail the page.
11. THE shell SHALL send the count only for the Acting_Profile and SHALL NOT include the counts of other managed profiles (open question 4).

### Area 3: Recording profile views

### Requirement 7: Record one view for a signed in visit

**User Story:** As a page owner, I want to know who viewed my page, so that I have a reason to come back.

#### Acceptance Criteria

1. WHEN an Onboarded_User opens a Public_Profile_Page `/[handle]` that belongs to another profile, THE Profile_View_Recorder SHALL call `record_profile_view` once with the Acting_Profile as `p_viewer` and the page profile as `p_viewed`.
2. THE Profile_View_Recorder SHALL run through the Server_Client of the signed in user and SHALL NOT use the secret key or the admin client.
3. THE Profile_View_Recorder SHALL run on the server after the response is sent, for example with Next.js `after()`, so that the page render performs no write and the page is not slowed (open question 6).
4. IF `record_profile_view` fails, THEN THE Profile_View_Recorder SHALL show the viewer no error, SHALL NOT change the page, and SHALL log only an error name or code.
5. IF `record_profile_view` raises `profile_view.own_page`, THEN THE Profile_View_Recorder SHALL treat it as nothing to do and SHALL NOT log it as an error.
6. WHEN the same Acting_Profile opens the same page again on the same Nairobi day, THE Database SHALL keep one view and one Notification, and THE Profile_View_Recorder SHALL NOT need to detect this itself.
7. THE Profile_View_Recorder SHALL NOT run during render and SHALL NOT be a Server_Action called from the client (open question 6).

### Requirement 8: Record nothing in the cases that must stay silent

**User Story:** As a visitor and as an owner, I want views recorded only for real, signed in visits to someone else's page, so that the "who viewed you" list is honest.

#### Acceptance Criteria

1. IF the visitor is a Signed_Out_Visitor, THEN THE Profile_View_Recorder SHALL record nothing.
2. IF the visitor is signed in but not onboarded, THEN THE Profile_View_Recorder SHALL record nothing.
3. IF the page belongs to the Acting_Profile or to any profile the login manages, THEN THE Profile_View_Recorder SHALL record nothing and SHALL NOT call `record_profile_view`.
4. WHILE the Preview is rendered, THE App SHALL record nothing, and THE Preview code SHALL contain no call to `record_profile_view`, so that the View as Silence_Test keeps passing.
5. IF the request is a Prefetch_Request, THEN THE Profile_View_Recorder SHALL record nothing.
6. IF the handle does not exist, or the page renders the not found or an error page, THEN THE Profile_View_Recorder SHALL record nothing.
7. THE Profile_View_Recorder SHALL record nothing for search results, so that appearing in a result list is not a view.
8. THE Profile_View_Recorder SHALL record nothing for post pages `/p/<id>` (open question 3).
9. WHEN a view is recorded, THE Profile_View_Recorder SHALL use the Acting_Profile as `p_viewer`, so that a business Acting_Profile records the view under the business name (open question 7).
10. THE App SHALL record at most one call to `record_profile_view` for one visit, and SHALL record none for a visit that only prefetches the page.

### Requirement 9: Tell people that signed in visits are visible

**User Story:** As a visitor, I want to be told that the page owner can see that I visited, so that I am not surprised.

#### Acceptance Criteria

1. THE Privacy page SHALL state in one plain line, in English and Swahili, that signed in visits to a profile are visible to the owner of that profile.
2. WHEN `docs/LEGAL.md` is updated for this spec, THE document SHALL record, in the same update, all three of: the viewer visibility, the profile view and notification retention gap, and the decision on a switch to browse without being seen (open question 11).
3. THE App SHALL NOT add a switch to browse without being seen in this spec (open question 11).
4. IF an update of `docs/LEGAL.md` omits any one of the three items in criterion 2, THEN THE developer SHALL treat criterion 2 as not met and SHALL complete the update.

### Area 4: The weekly search summary

### Requirement 10: Show the weekly search summary

**User Story:** As a person or business owner, I want to see how often I appeared in search last week, so that I see my reach.

#### Acceptance Criteria

1. WHEN a Weekly_Summary Notification is shown, THE Notification_Row SHALL show the count and the week's start and end dates from `data`, formatted as Nairobi dates, in the interface language.
2. THE Notification_View_Model SHALL use the singular wording when the count is 1 and the plural wording otherwise in English, and SHALL use the wording that the Swahili rules of Requirement 14 require for the count in Swahili.
3. THE Weekly_Summary row SHALL show no Actor, and SHALL use a translated neutral avatar.
4. IF `count`, `week_start` or `week_end` is missing or not valid, THEN THE Notification_View_Model SHALL show the row with the sentence without the missing part, or leave it out when the count is missing, and SHALL NOT throw.
5. THE App SHALL NOT change the `pg_cron` job or `private.send_weekly_search_summaries`.
6. THE developer SHALL report whether the job `pavio-weekly-search-summary` exists and has run on the hosted project, using a read only query, and SHALL record the answer in the pull request.

### Area 5: Silence and privacy

### Requirement 11: Show nothing private

**User Story:** As Dominic, I want a notification to reveal nothing that a viewer should not see, so that Pavio's privacy promise holds.

#### Acceptance Criteria

1. THE Notifications_Screen code SHALL NOT read or select a vouch body, content text, file path, circle private name, member label or circle id.
2. THE Notifications_Screen code SHALL NOT join or query `content_items`, `circles`, `circle_members`, `vouches` or `profile_views`.
3. THE App SHALL create, edit or delete Notifications from the App only by setting `read_at`, and SHALL NOT use the secret key or the admin client in notification code.
4. THE App SHALL create no Notification when a connection request is declined, a relationship is removed, a circle changes, a vouch is hidden or content is posted, and SHALL add no code or migration that does.
5. THE `vouch_received` row SHALL show the Actor and the fixed sentence only, with no vouch text and no audience information.
6. IF the Actor of a Notification cannot be resolved from the current profile or from a usable Actor_Snapshot, THEN THE Notifications_Screen SHALL show a neutral row with a translated neutral name and no link, and SHALL NOT reveal that something was hidden or deleted.
7. THE Notifications_Screen SHALL NOT reveal who else can see an item or which circle a person is in.
8. THE App SHALL log only error names or codes in notification code, and SHALL NOT log `error.message`, an Actor name, a handle or any `data` content.
9. IF the Notification_Type is an Unknown_Type, THEN THE Notifications_Screen SHALL leave the Notification out, and SHALL NOT reveal that something was hidden or deleted.
10. THE Weekly_Summary SHALL NOT be subject to criterion 6, because the Weekly_Summary has no Actor by design.

### Requirement 12: Report repeat notifications

**User Story:** As Dominic, I want to know whether people can spam a recipient by repeating an action, so that I can decide what to do.

#### Acceptance Criteria

1. THE developer SHALL test on a non production path or by reading the trigger code whether follow, unfollow and follow again, and request, cancel and request again, each create a new Notification, and SHALL report the result and the effect on the Unread_Count to Dominic (open question 8).
2. THE developer SHALL NOT add a migration, trigger change or App side workaround for repeat notifications without Dominic's approval.
3. WHERE Dominic approves a database fix, THE migration SHALL be told to Dominic before it is applied and SHALL come with a pgTAP test.
4. THE report of criterion 1 SHALL include the finding and candidate remediation options for Dominic to approve, for example no change, one unread Notification per actor, recipient and type, or a time window between repeats, and SHALL make no change before Dominic approves one (open question 8).

### Area 6: Caching, English and Swahili

### Requirement 13: Never cache notifications

**User Story:** As a recipient, I want my notifications never stored where another person on the same device could read them, so that my privacy holds.

#### Acceptance Criteria

1. THE Notifications_Screen SHALL respond with `Cache-Control: private, no-store`.
2. THE App SHALL add `/notifications` to the `network-only.ts` list so that the service worker never caches it.
3. THE App SHALL add `/notifications` to the signed out redirect list and to the robots disallow list.
4. THE App SHALL confirm that `notifications` is a reserved handle, and `reserved-handles.test.ts` SHALL pass.
5. THE Server_Actions of this spec SHALL send no cacheable response.

### Requirement 14: English and Swahili

**User Story:** As a Swahili speaking user, I want every notification string in Swahili, so that the screen reads naturally.

#### Acceptance Criteria

1. THE App SHALL put every new string in `src/config/strings/en.ts` and `src/config/strings/sw.ts` with identical keys, read through `t()`.
2. THE Swahili strings SHALL use natural Swahili with correct noun class agreement between the counted noun and the number, for the weekly count and for the Unread_Count label, and SHALL use more than two forms or a restructured phrasing where one pair of forms cannot agree for every count.
3. THE developer SHALL list every new Swahili string in `swahili-strings.md` in the spec folder and in the pull request for Dominic's review.
4. THE App SHALL NOT hard code the product name, the tagline or any interface text in components.
5. THE Swahili strings SHALL NOT copy a singular and plural pair from the English strings without checking noun class agreement.

### Area 7: Verification

### Requirement 15: Unit tests

**User Story:** As Dominic, I want example based tests for the notification logic, so that the privacy and the wording are proven.

#### Acceptance Criteria

1. THE test suite SHALL test the Notification_View_Model for each of the six types, a deleted Actor, an unknown type, and missing or bad `data`.
2. THE test suite SHALL test the wording of the Weekly_Summary and of the Count_Badge label for the counts 0, 1, 2 and a larger count, in English and Swahili, including each Swahili form used.
3. THE test suite SHALL test dates just before and just after midnight in Nairobi_Time, where a Notification created at 21:00 UTC SHALL show 00:00 of the next Nairobi calendar day and a Notification created at 20:59 UTC SHALL show 23:59 of the same Nairobi calendar day as its UTC date.
4. THE test suite SHALL test the Count_Badge cap: 0 shows nothing, 9 shows "9", 10 shows "9+".
5. THE test suite SHALL test the Mark_Read_Action for the Acting_Profile filter, a non uuid id, an id of another profile, and repeating the same call.
6. THE test suite SHALL test the Profile_View_Recorder and SHALL cover each of these cases: a signed in visit to another profile records once; a Signed_Out_Visitor, a not onboarded user, an own page, a managed page, the Preview, a prefetch, a missing handle, an error render, search results and a post page record none; `profile_view.own_page` is swallowed; any other failure shows nothing to the viewer.
7. THE test suite SHALL test that the Notifications_Screen query filters by the Acting_Profile id, using example profiles rather than generated input.
8. THE test suite SHALL NOT include property based tests or `fast-check` for this spec.
9. THE test suite SHALL test that an Unknown_Type Notification is left out of the list, the Unread_Count and Mark all as read, and that a malformed Cursor shows the first page.

### Requirement 16: Silence test

**User Story:** As Dominic, I want an automatic check that notification code stays silent and private, so that a later change cannot leak.

#### Acceptance Criteria

1. THE Silence_Test SHALL scan the notification code and fail IF it contains a read of `content_items`, `circles`, `circle_members` or `vouches`, a vouch body field, or a circle id.
2. THE Silence_Test SHALL fail IF the notification code imports the admin client or the secret key.
3. THE Silence_Test SHALL fail IF the notification code logs `error.message`.
4. THE Silence_Test SHALL fail IF a `<Link>` in the notification code has no `prefetch={false}`.
5. THE existing View as Silence_Test SHALL still pass with no change to its forbidden names.

### Requirement 17: Database and end to end tests

**User Story:** As Dominic, I want the existing database proofs re run and the route tested, so that nothing regressed.

#### Acceptance Criteria

1. THE developer SHALL run `12_signals.test.sql` and `20_circle_silence.test.sql` and SHALL report the result.
2. THE developer SHALL add a pgTAP test only if a migration is added.
3. THE developer SHALL NOT run the property test suite as a routine check, and SHALL NOT add property tests. IF this spec changes a policy or a function, THEN THE developer SHALL stop and ask Dominic first.
4. THE Playwright suite SHALL test that a signed out request to `/notifications` redirects to sign in with `Cache-Control: private, no-store`, and that the service worker does not cache `/notifications`.
5. WHERE a test account has credentials injected through CI or local environment variables that are never committed and never printed, THE Playwright suite SHALL treat it as a login that exposes no secret and SHALL test the flow of Brian viewing, requesting and Amina accepting with it.
6. THE developer SHALL run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the Playwright suite and the Supabase advisors, and SHALL treat any advisor result new against the baseline in `docs/SECURITY.md` as a finding.
7. IF the environment variables of criterion 5 do not exist, THEN THE developer SHALL skip the signed in flow and SHALL record the skip and the reason.

### Area 8: Process

### Requirement 18: Things only Dominic can do

**User Story:** As Dominic, I want exact numbered steps for what only I can do, so that I can check each notification type by eye.

#### Acceptance Criteria

1. THE developer SHALL state which of the six Notification_Types already exist for the demo or test accounts from the seed, and how to create the rest through the app (for example Brian opens Amina's page, requests, and Amina accepts).
2. THE developer SHALL state that the Weekly_Summary cannot be triggered from the App and SHALL give numbered steps for Dominic to create one, without running the private function against the hosted project.
3. THE developer SHALL NOT touch `supabase/seed/`, run a seed, or call a private function against the hosted project without Dominic's approval.
4. THE developer SHALL NOT invent or print a credential, and SHALL stop and ask Dominic after writing the steps.

### Requirement 19: Documents

**User Story:** As Dominic, I want the project documents to match what was built, so that the next spec starts from the truth.

#### Acceptance Criteria

1. WHEN a task is done, THE developer SHALL add an entry to `DEVLOG.md` and update `PROGRESS.md`.
2. WHEN the spec is done, THE developer SHALL update `docs/ARCHITECTURE.md`, `docs/SECURITY.md` (the route, view recording and the silence rules), `docs/LEGAL.md` (viewer visibility and the retention gap for views and notifications) and `docs/future-features.md` (email and push, a switch to browse without being seen, retention).
3. THE developer SHALL update `AGENTS.md` only if a command changed.
4. THE developer SHALL record each meaningful choice in `docs/decisions/029-...md` onward.

### Requirement 20: Reviews and pull request

**User Story:** As Dominic, I want the reviewers run once at the end and one pull request ready, so that I can merge with confidence.

#### Acceptance Criteria

1. WHEN all tasks are done, THE developer SHALL run `privacy-reviewer` (what a notification reveals, view recording, acting profile filtering, caching), `security-reviewer` (the actions, ids from the client, the route) and `design-reviewer` (screenshots with all six types, read and unread, the empty state and the header count, light and dark, phone and desktop).
2. THE developer SHALL fix every Critical and High finding before the pull request.
3. THE developer SHALL follow `git.md`: atomic Conventional Commits staged by path, the spec branch pushed after each task, and a pull request titled `Spec 07: Notifications` with the headings Summary, Spec, Tasks completed, Database changes, Tests, Reviews and Notes.
4. THE pull request SHALL include the list of new Swahili strings, the weekly job report (Requirement 10.6) and the repeat notification report (Requirement 12.1).
5. WHEN the pull request is ready, THE developer SHALL stop and ask Dominic to review and merge, and SHALL NOT merge it.

### Requirement 21: Order and branch

**User Story:** As Dominic, I want small ordered tasks that each end with passing checks, so that the app builds after every step.

#### Acceptance Criteria

1. THE first task SHALL create the branch `spec/07-notifications` from an up to date `main` after Spec 06 is merged.
2. THE tasks SHALL be ordered: branch, pure logic, queries, mark read actions, screen, header count and navigation, view recording, translations and the Privacy line, caching and routes, tests, documents, reviews, pull request.
3. THE tasks SHALL mark every task that needs Dominic.
4. WHEN a task ends, THE App SHALL build, type check and pass its tests.
5. THE spec SHALL add no database migration unless a real gap is found, and IF one is found, THEN THE developer SHALL tell Dominic before applying it.

### Requirement 22: What is cut first

**User Story:** As Dominic, I want to know in advance what to drop if time runs short, so that the core stays complete.

#### Acceptance Criteria

1. IF time runs short, THEN THE developer SHALL cut in this order: inline Accept and Decline (Requirement 4), grouping of views (open question 3a), older pages (Requirement 1.6).
2. THE developer SHALL NOT cut view recording (Requirements 7 and 8), the privacy checks (Requirements 11, 13 and 16) or the reviews (Requirement 20).

## Open questions for Dominic

Each question has a recommended answer. Questions marked Decided have a final answer that the requirements above state as behaviour. The other questions use the recommended answer until Dominic decides.

1. **When do items become read?** Recommended: a "Mark all as read" button, plus one item marked read when its link is followed. Opening the screen alone does not mark anything, and a prefetch never does.
   **Decided:** a "Mark all as read" button, plus one item marked read when its link is followed, through a Server_Action form submit and never a GET route. Rendering or prefetching never marks anything read.
2. **Accept and Decline on the row, or a link to `/connections`?** Recommended: Accept and Decline on the row only while the request is still pending, reusing `respond`. This is the first thing cut; the fallback is a link to `/connections`.
   **Decided:** the `connection_request` row always links to `/connections`. Inline Accept and Decline stay optional, only while the request is pending, reusing `respond`, and are the first item cut.
3. **One row per view, or grouped?** Recommended: one row per view (the Database keeps one per viewer and day), with no grouping. Grouping is cut. Sub question 3a: if grouped, group by Nairobi day. Do post pages `/p/<id>` count as views? Recommended: no, only the profile page `/[handle]` counts.
4. **Should the header show a count for my other managed profiles?** Recommended: no, only the Acting_Profile. Switching profile shows its own count.
5. **When does the count refresh?** Recommended: on every full page load and after every action that changes read state or a relationship, with no polling and no realtime. A client side navigation that does not render the layout again may show a stale count until the next refresh.
   **Decided:** a stale Count_Badge after a client side navigation is acceptable. Only a full page load and an explicit Mark_Read_Action or relationship Server_Action revalidate. The design states this.
6. **Where is the view recorded?** Recommended: on the server after the response using `after()`, with a prefetch check, so the render stays free of writes. The fallback is a small Server_Action called once from the page.
   **Decided:** on the server after the response is sent (for example `after()`), with a prefetch check. Not a client called Server_Action and not during render.
7. **Does a business Acting_Profile record views under its own name?** Recommended: yes. Every action is performed as a profile (product.md), so the viewer is the Acting_Profile.
8. **Repeated follows and requests.** Facts show each insert creates a new Notification. Recommended: report what happens and ask. No migration without approval.
   **Decided:** report the finding with candidate remediation options for Dominic to approve. No change without approval.
9. **How are older notifications reached?** Recommended: an "Older" link using a `?before=<created_at>` cursor, 20 per page, no client JavaScript.
   **Decided:** an "Older" link with a keyset Cursor of the last `created_at` and `id`, 20 per page, no client JavaScript. A bad Cursor shows the first page.
10. **Current profile or snapshot first?** Recommended: current public profile fields first, snapshot as the fallback, so a renamed handle never gives a broken link.
11. **A switch to browse without being seen?** Recommended: not in this spec. It needs a migration. The Privacy line (Requirement 9) is the honest minimum, and the switch goes in `docs/future-features.md`.
12. **Retention of views and notifications?** Recommended: not in this spec. Record the gap in `docs/LEGAL.md`.
