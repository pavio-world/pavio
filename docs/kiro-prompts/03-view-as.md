# Prompt for Kiro: Spec 03, View As

---

Create a feature spec named `03-view-as` for Pavio. Read every file in `.kiro/steering/`, then `AGENTS.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/CODE_STYLE.md`, `docs/LEGAL.md`, `docs/future-features.md` and `docs/decisions/`. Then read the spec 00 requirements and design for `can_view`, `page_items`, `view_as` and the Story_Label_Function (Requirements 20 and 21), and the spec 01 and spec 02 requirements and design, because this spec builds on all three. `product.md` and `privacy.md` are the source of truth.

## Before you start

1. Confirm the spec 02 pull request (#4) is merged into `main` and that local `main` is up to date. If it is not merged, stop and tell me. Only one spec branch is open at a time (git.md).
2. Create the branch `spec/03-view-as` from `main`.

## What this spec is

"View as" lets the owner of a page preview that page exactly as another viewer would see it: a stranger, one of their connections, a member of one of their circles, or, for a business, a follower. It is a screen in the app. It is not the same thing as `can_view`. `can_view` is the database rule that decides what any real visitor may see. "View as" only asks that same rule a question on the owner's behalf, through the existing `view_as` function, and shows the answer. It must never decide visibility itself (privacy.md rule 2) and it must never show the owner more than the simulated viewer could see.

The database side is finished (spec 00). This spec builds the picker, the preview screen and the server code around `view_as`, and a section renderer that later specs plug into. It creates no content, no stories, no vouches, no search and no notifications.

Done means: as Amina I open my own page, press View as, and choose "A stranger", then a connection, then a member of one of my circles. Each time the preview shows my page the way that person would see it, clearly marked as a preview, with nothing I could do from it that changes data. A viewer who cannot see an item does not see it in the preview either. The type check, tests and the privacy, security and design reviews pass.

## Scope

**1. Where View as lives**

* A "View as" entry on your own profile page, shown only when the acting profile is the page owner or a profile you manage (the same ownership rule as the edit entry). It is never shown on someone else's page.
* A preview route in `(app)`. Propose the exact shape in the design and raise it with me (for example `/view-as` acting as the current profile, with the chosen viewer in a validated query parameter, versus a sub route of the profile page). Any new top level route must be a reserved handle.
* The preview always acts as the current acting profile. A business owner previews the business page. Validate the acting profile on the server with the existing helper, never trust the cookie.

**2. The viewer picker**

* Options: **A stranger** (a signed out visitor, which is a null simulated viewer in `view_as`), **one of my connections**, and for a business **one of my followers**. For a person page, "a connection" is an accepted connection. Read `my_relationships` and the circle tables and use them. Do not add search.
* A way to choose "a member of this circle": pick a circle, then pick one of its members. The owner owns their circles, so the owner may see circle names and members here. The private circle name stays on the owner's own screens only and must never appear in the preview itself.
* The simulated viewer id comes from the client, so validate it on the server: it must be a uuid and must be one of the owner's accepted connections or followers. Anything else falls back to "A stranger", or is refused with a friendly message. Do not rely on the database alone for this.
* A signed in person with no relationship to the owner sees exactly what a signed out visitor sees, so "A stranger" covers both. Say so in one short line in the picker.
* The picker works on a 360 px phone: touch targets of at least 44 px, no horizontal scrolling, and a native control where one fits.

**3. The preview**

* Call `view_as(owner, simulated_viewer)` only. Do not call `can_view`, `page_items`, or query `content_items` or `vouches` directly for the preview. Render exactly the rows that come back.
* A persistent, clearly visible banner at the top: "Previewing as <who>" in both languages, with a button to change the viewer and a button to leave the preview. The banner and preview must be impossible to mistake for the real page.
* The preview is read only. Nothing in it writes data: no Connect, Follow, Accept, Edit or any other action works while previewing. The relationship button in the header is either hidden or shown disabled with a short explanation. Decide in the design and raise it with me.
* Show the header (name, handle, dot colour, "what I do" tags, bio, business category and city) the way a viewer would see it. These are public profile fields today, so the preview header is the same for every viewer. Say so in the design.
* The page sections come from the rows returned: content items, the owner's Top 8, and received vouches that are not hidden. Group them by `section` and show them in the order the function returns them.
* Build a small **section renderer registry**: a map from a content type (and the Top 8 and received vouch sections) to a component. Provide a generic fallback card for any type that has no renderer yet, so rows from the demo seed still show something sensible. Later specs (writing, gallery, status, stories, vouches) only add a renderer to the registry. Put the registry in `src/features/view-as/`. Keep each renderer a pure display component that takes plain props, so the real profile page can reuse it later.
* Stories: show the label the function returns (the member label, "Only for you", or "Shared with you"). Never show a circle id, a private circle name, or the list of circles a story was shared to. The `audience` value is returned only when the viewer is the owner, so in the preview it is empty. Do not show an audience label in the preview.
* Expired stories are visible to nobody except the owner, so a preview as anyone else never shows them. Do not special case this in the app. If the database says it is not there, it is not there.
* An empty preview is a real state: if the viewer sees nothing in a section, show a friendly translated line such as "This viewer sees nothing here yet", not a blank page and not an error.

**4. Silence and leak rules (check these explicitly)**

* The preview never shows the owner more than the simulated viewer could see (spec 00 Property 6). The screen must add nothing of its own beyond the banner and the public header.
* Nothing in the preview, in the URL, in logs or in analytics may reveal which circles the simulated viewer is in. The owner chose the viewer, so the owner knows. Nobody else is told anything. No notification, no profile view record, no story view record is created by previewing. Check that `view_as` does not call `record_profile_view`, and that the preview page does not.
* The preview is a signed in, private page: `Cache-Control: private, no-store`, never in the service worker cache (add the route to `network-only.ts`), and never in the sitemap or robots allow list.
* A private item and a missing item must look the same to everyone, including in the preview.

**5. English and Swahili**

* Every string in English and Swahili with identical keys (the parity hook checks it). Natural Swahili. List all new Swahili strings in the pull request so I can review them. The second native speaker check still applies before launch.

**6. Security baseline**

* Validate every input with Zod on the server (viewer id, circle id, viewer type). Server actions or server components only. Generic error messages to users.
* Map `view_as.not_owner` (PT403) and any other error code to a friendly translated message through the existing Error_Map.
* No new `NEXT_PUBLIC_` variable. No secret key outside `admin.ts`.
* Do not add database migrations unless you find a real gap in `view_as` or `page_items`. If you do, tell me before applying it and add a pgTAP test with it. Spec 00 already tests these functions, so a gap here is unlikely.

## Things only I can do

Write exact, numbered steps for each of these, then stop and ask me. Never invent a credential and never print one.

* If the design needs demo accounts with circles and content to review the preview by eye, list the exact accounts and data you need and ask me before you touch `supabase/seed/`. Do not run any seed against the hosted project without my approval.

## Tests

* Vitest unit tests: the viewer id validation (uuid, not a connection, not a follower, a stranger fallback), the picker option building for a person and for a business, the grouping of returned rows into sections, the section renderer registry (a known type, an unknown type falling back to the generic card), the preview state function (every viewer type), and that the banner text names the right viewer. Keep the pure logic free of React so it is easy to test.
* Playwright smoke tests: `/view-as` (or the route you choose) redirects to `/sign-in?next=<path>` when signed out, and the route and its sub paths carry `Cache-Control: private, no-store`. A signed in end to end flow is optional; do it only with a seeded demo login that exposes no secrets, otherwise record the skip and why, as in spec 02.
* pgTAP only for a migration you add. Property tests: spec 00 already proves Property 6 in `view-as.property.test.ts`. Run that one file once before the pull request. Run the other property files only if you change a policy or a function.
* Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the Playwright suite, and the advisors. The advisor baseline is 6 `anon` and 28 `authenticated` function warnings plus leaked password protection. Anything new is a finding.

## Documents to update at the end

* `AGENTS.md` commands, if any changed.
* `PROGRESS.md`, `DEVLOG.md` (the build diary hook does this per task).
* `docs/ARCHITECTURE.md` current state, `docs/SECURITY.md` for the new route and its caching, `docs/DATABASE.md` only if you added a migration.
* `docs/decisions/011-...md` for any meaningful choice (for example the route shape, or the section renderer registry and how later specs plug into it).

## Reviews and pull request

Before the pull request, run `privacy-reviewer` (what the preview can reveal, the ownership check, the simulated viewer validation, the rule that previewing creates no record), `security-reviewer` (the new route, the query parameter and the server code), and `design-reviewer` (screenshots of the picker, the banner and the preview in each viewer state, an empty preview, light and dark, at a phone width and a desktop width). Fix every Critical and High finding. Follow git.md: atomic Conventional Commits staged by path, push the branch, open the pull request with the required headings, then stop. I review and merge.

## How I want the spec written

* Requirements in EARS format, grouped by the numbered areas above, each with acceptance criteria.
* Run Analyze Requirements and resolve ambiguities with me before the design. Raise at least these: the route shape, whether the relationship button in the preview header is hidden or disabled, whether the circle member picker groups viewers by circle or lists all connections with a circle filter, how the generic fallback card should look, what the picker offers a business with no followers yet, and whether the preview should remember the last viewer you chose.
* Design: how the owner reaches the preview, how the viewer is validated on the server, the single call to `view_as`, how rows become sections, the section renderer registry and how later specs add to it, the banner and the read only guarantee, and how the silence rules are checked. Include correctness properties only where they are real invariants (for example: the preview renders exactly the rows `view_as` returns and no others; no circle private name or circle id appears in anything rendered for a simulated viewer; an invalid simulated viewer id never reaches `view_as`).
* Tasks: small, ordered, each ending with passing checks. Order: branch, reserved handles migration if the route needs one, viewer validation and picker logic, the section renderer registry, the preview route and banner, the entry on the profile page, translations, tests, documents, reviews, pull request. Mark the tasks that need me.
* Follow the build diary and commit rules in structure.md and git.md.
