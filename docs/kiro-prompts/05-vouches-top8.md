# Prompt for Kiro: Spec 05, Vouches and the Top 8

---

Create a feature spec named `05-vouches-top8` for Pavio. Read every file in `.kiro/steering/`, then `AGENTS.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/CODE_STYLE.md`, `docs/LEGAL.md`, `docs/future-features.md` and `docs/decisions/`, especially decision 001 (vouches in their own table), 002 (`can_view`) and the spec 03 and 04 decisions. Then read the spec 00 requirements and design for vouches (Requirement 14, and decisions NQ-2, NQ-4 and OQ-7), `page_items`, `can_view` and the vouch functions, and the spec 01 to 04 requirements and design, because this spec builds on all of them. `product.md` and `privacy.md` are the source of truth.

## Before you start

2. Create the branch `spec/05-vouches-top8` from `main`.

## What this spec is

A vouch is one profile telling the world, in a few words, that it trusts another. Each author can feature up to eight of the vouches they wrote: that is their **Top 8**, shown on the author's own page (the MySpace "my 8 people"). The subject's page shows the vouches they received as **endorsements**, and the subject can hide a received vouch from their own page. Featured public vouches also lift a profile in search (Search_Trust).

The database side is finished (spec 00): the `vouches` table, its guards, `create_vouch`, `set_top8`, `my_received_vouches`, `set_item_audience`, `page_items` and the `vouch_received` notification trigger. This spec builds the screens and server code around them, and it builds the first real sections on the profile page. It adds no new visibility logic in TypeScript and no new ranking.

It builds no notifications screen (the `vouch_received` notice is created by the database and shown in spec 07), no writing, gallery, status or stories, and no AI features.

Done means: as Amina I open Brian's page, press Vouch, write a few words, choose who can see it, and send it. I open my vouches screen, feature Brian in my Top 8, move him to the top, and swap someone out. My own page shows my Top 8 to the people allowed to see each vouch. Brian's page shows the vouch as an endorsement, and Brian can hide it from his page without Amina ever being told. A stranger sees only the public ones. Searching for Brian ranks him higher once public vouches feature him. The type check, tests and the privacy, security and design reviews pass.

## Scope

**1. Writing a vouch**

* A Vouch button on another profile's page, next to the relationship button. Whether it shows, and in what state, comes from one pure function, like the relationship button function, unit tested for every row of the rules table below. Never decide eligibility by guessing in the component.
* The rules (spec 00 Requirement 14). Read the `create_vouch` function and its guards before writing code, and map every error code to a friendly translated message through the Error_Map.
  * Allowed: a person who is an accepted connection of the other person, a business who is an accepted connection of another business, and a person who follows a business.
  * Never allowed, so no button at all: a business vouching for a person, vouching for yourself, vouching for a page you manage, and a signed out visitor (show a Sign in to vouch prompt that returns to the page).
  * One vouch per author and subject. If one exists, the button becomes Edit your vouch.
  * Every action is performed as the acting profile, validated on the server with the existing helper.
* The vouch form: text of 1 to 500 characters (plain text only, newlines kept, no links turned into markup), and an audience: public, connections, or chosen circles. **The default is public** (decision NQ-2, which updates the earlier default). Explain in one short line that a public vouch that you feature also helps this person in search. When circles is chosen, the author picks from their own circles; only the author sees their circle names. Nobody else is ever told which circles a vouch was shared to.
* The author can edit the text and the audience, and delete the vouch. The subject can do none of these, only hide it (area 3).

**2. The Top 8**

* A vouches screen at `/vouches` in `(app)`, acting as the current profile. It lists the vouches I wrote, and shows which are featured and in what position.
* Feature and unfeature a vouch, reorder the featured ones, and swap one featured vouch for another. Use `set_top8` with the full ordered list of vouch ids, so a swap happens in one transaction and the database enforces the limit of eight and the unique positions. Reordering uses native, accessible controls (move up and move down buttons), not drag and drop. It must work on a 360 px phone with touch targets of at least 44 px.
* Show the limit clearly: "5 of 8 featured". A ninth is refused with a friendly message, not an error page.
* A short, translated note on a featured vouch whose audience is not public: it still shows to the people who can see it, but only public featured vouches count toward search ranking.
* The Top 8 on the author's page shows the featured vouches in position order, each only where the viewer is allowed to see it (area 4). If the viewer can see none, the section is simply absent for that viewer, with no "hidden" placeholder and no count.

**3. Received vouches and hiding**

* On the same `/vouches` screen, a Received tab listing the vouches about me, through `my_received_vouches`. Each has a Hide from my page and a Show again control. Hiding changes only whether it shows on my page (`hidden_by_subject`). It never deletes or edits the vouch, and it does not change Search_Trust (decision NQ-4).
* **Silence:** the author is never told the subject hid a vouch. Nothing the author can read, in the page, the screens, the data or a notification, may reveal the hidden flag. The column is not granted for select. Check that the app does not try to read it for anyone but the subject.
* The subject always sees vouches about them, whatever the author chose as the audience, but must never be shown the audience or the circles the author picked. The data for the Received tab must not include them.

**4. Showing vouches on the profile page**

* The profile page `/[handle]` becomes viewer aware. Today it shows only the header. Add the sections that `page_items` returns: the owner's **Top 8** and the **Endorsements** (received vouches that are not hidden). Call `page_items(owner, viewer)` and nothing else. Do not call `can_view`, and do not query `vouches` or `content_items` directly for the page.
* The viewer is the acting profile when signed in, or null when signed out. The server chooses it from the acting helper, never from a query parameter or the client.
* Build the first two real renderers for the Section_Registry from spec 03 (`top8` and `received`) and register them. Keep them pure display components that take plain props. Use the **same** section list component and renderers on the real page and in the View as preview, so the preview and the real page cannot drift. Register nothing for content types that do not exist yet; the Generic_Card still covers them.
* Top 8 card: the subject's initials on their dot colour, name, handle, a short excerpt of the vouch text and a link to their page. Endorsement card: the author's name and handle, the vouch text and a link. Author and subject names come from public profile fields.
* A page whose owner has no visible vouches shows no empty frame for a stranger. Show a gentle prompt only to the owner viewing their own page ("Vouch for people you trust to build your Top 8").
* The page now varies by viewer, so it must be sent `Cache-Control: private, no-store` and stay out of the service worker cache. Check what the page does today, and say what you changed. A missing handle and a hidden one must still look the same.
* Search results are unchanged, but a profile that now has public featured vouches has a Search_Trust above zero. Decision 016 hid Search_Trust until vouches exist. Raise whether to show it now and how (see the questions below).

**5. Navigation and entry points**

* Add a Vouches link to the signed in shell, next to Connections and Circles.
* `vouches` is a new top level route, so it must be a reserved handle. Add a migration and extend the pgTAP counts as in specs 01 and 02. `src/lib/supabase/reserved-handles.test.ts` must pass.
* Add `/vouches` to `network-only.ts` and the signed out redirect.

**6. English and Swahili**

* Every string in English and Swahili with identical keys (the parity hook checks it). Natural Swahili. List all new Swahili strings in the pull request so I can review them. The second native speaker check still applies before launch. Vouch text itself is user content and is never translated.

**7. Security and privacy baseline**

* Validate every input with Zod on the server: the vouch text (trim, 1 to 500, strip control characters), the audience, circle ids (uuid), vouch ids, the ordered Top 8 list (at most 8 unique uuids). Server actions for writes. Generic error messages to users.
* Never use `dangerouslySetInnerHTML` on vouch text. Render it as text. Vouches are public user content, so note the abuse and reporting gap already recorded in `docs/LEGAL.md` and do not try to solve it here.
* No new `NEXT_PUBLIC_` variable. No secret key outside `admin.ts`.
* Do not log vouch text or ids of private vouches. Log only an error name.
* Check that the `vouch_received` notification the database creates holds no vouch text and nothing from a circle only vouch that its recipient should not see in a preview. Report what you find. Do not add a migration to change it without asking me.
* Do not add database migrations unless you find a real gap beyond the reserved handle. If you do, tell me before applying it and add a pgTAP test with it. If you change a policy, a guard or a function, run the affected property tests.

## Things only I can do

Write exact, numbered steps for each of these, then stop and ask me. Never invent a credential and never print one.

* To review the sections by eye I need demo vouches: for example Amina featuring two people, Brian hiding one received vouch, a connections only vouch and a circles only vouch. If the existing seed does not have them, list exactly what you need and ask me before you touch `supabase/seed/`. Do not run any seed against the hosted project without my approval.

## Tests

* Vitest unit tests: the vouch button state function (every row of the rules table, including the cases that must show no button), the Zod schemas, the Top 8 reorder and swap logic (move up, move down, feature, unfeature, the ninth refused, a duplicate id), the mapping of every vouch error code to a message, the view model for a Top 8 card and an endorsement card, the registry lookups for the two new keys, and that the real page and the preview use the same section component. Keep pure logic free of React.
* A silence test in the style of specs 02 and 04, scanning `src/features/vouches/` and its routes: no select of `audience` or `hidden_by_subject` for anyone but the permitted party, no direct `vouches` query for page listing, no `can_view` call from the app, no admin client import, no `dangerouslySetInnerHTML`, and no vouch text in a `console` call.
* pgTAP only for a migration you add. Property tests: run `top8.property.test.ts` once before the pull request, and `view-as.property.test.ts` once because the preview now renders vouch sections. Run the others only if you change a policy or a function.
* Playwright smoke tests: `/vouches` redirects to `/sign-in?next=/vouches` when signed out and carries `Cache-Control: private, no-store`, the profile page carries it too, a signed out visit to a profile with public featured vouches shows the Top 8 and Endorsements sections (against the demo data if it is in the hosted database, otherwise record the skip), and the service worker does not cache `/vouches`. A signed in flow is optional; do it only with a seeded demo login that exposes no secrets, otherwise record the skip and why, as in specs 02 to 04.
* Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the Playwright suite, and the advisors. The advisor baseline is 6 `anon` and 28 `authenticated` function warnings plus leaked password protection, unless a migration here changes it. Anything new is a finding.

## Documents to update at the end

* `AGENTS.md` commands, if any changed.
* `PROGRESS.md`, `DEVLOG.md` (the build diary hook does this per task).
* `docs/ARCHITECTURE.md` current state (the profile page now calls `page_items`, the two registered renderers, the `/vouches` route), `docs/SECURITY.md` for the new route, the caching change and the silence rules, `docs/DATABASE.md` only if you added a migration.
* `docs/LEGAL.md`: add that vouch text is public user content and falls under the existing abuse and reporting gap.
* `docs/decisions/017-...md` for any meaningful choice (for example how the vouch button decides, how the page lists sections, or how reorder works).

## Reviews and pull request

Before the pull request, run `privacy-reviewer` (what a vouch can reveal to the author, subject and strangers, the hidden flag, the audience and circles, the notification content, the page cache), `security-reviewer` (the new route, the server actions and the text rendering), and `design-reviewer` (screenshots of the vouch form, the vouches screen with featured and unfeatured vouches, a Top 8 section and an Endorsements section on a profile page, the empty state for the owner and for a stranger, and the View as preview of the same page, light and dark, at a phone width and a desktop width). Fix every Critical and High finding. Follow git.md: atomic Conventional Commits staged by path, push the branch, open the pull request with the required headings, then stop. I review and merge.

## How I want the spec written

* Requirements in EARS format, grouped by the numbered areas above, each with acceptance criteria.
* Run Analyze Requirements and resolve ambiguities with me before the design. Raise at least these: whether to show Search_Trust in search results now that it can be above zero and in what form, whether the vouch form lives on the profile page or on its own route, whether a vouch can be edited after it is featured, what the Top 8 section looks like when fewer than eight are featured (a plain list versus a grid with empty slots, which would reveal the count), how to show endorsements when there are many (a cap and a Show all link, or pagination), whether an author can delete a vouch that is featured (and what happens to the position), what a business profile's Top 8 is called, whether the preview and real page share one Section_List, and how the page is cached.
* Design: how the vouch button decision is made, the create, edit and delete paths and which database function each uses, how reordering becomes one `set_top8` call, how `page_items` rows become the two sections with author and subject names, how the real page and the preview share one component, the caching change to the profile page, and how the silence rules are checked. Include correctness properties only where they are real invariants (for example: the page renders exactly the rows `page_items` returns; the author never receives the hidden flag; no audience or circle appears in data returned to a subject; the app never sends a Top 8 list of more than eight ids).
* Tasks: small, ordered, each ending with passing checks. Order: branch, reserved handles migration, pure logic (button state, schemas, reorder), the vouch form and actions, the vouches screen (written and received), the section renderers and registry, the profile page sections and caching, navigation, translations, tests, documents, reviews, pull request. Mark the tasks that need me.
* Follow the build diary and commit rules in structure.md and git.md.
