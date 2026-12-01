# Prompt for Kiro: Spec 02, Connections, Follows and Circles

---

Create a feature spec named `02-connections-circles` for Pavio. Read every file in `.kiro/steering/`, then `AGENTS.md`, `PROGRESS.md`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/SECURITY.md`, `docs/CODE_STYLE.md`, `docs/LEGAL.md` and `docs/decisions/`. Then read the spec 00 requirements and design (relationships, circles, acting as) and the spec 01 requirements and design, because this spec builds on both. `product.md` and `privacy.md` are the source of truth.

## Before you start

Create the branch `spec/02-connections-circles` from `main`.

## What this spec is

The database already holds the rules for relationships and circles (spec 00), and the app shell, sign in and acting as exist (spec 01). This spec builds the screens and server code that let people use them: connect with people, follow businesses, answer requests, organise the people they know into circles, and create and edit a business page. It also builds the smallest public profile page that can carry a Connect or Follow button, because without a page there is nowhere to press it.

It builds no search, no vouches, no stories, no writing or gallery, no notifications and no "view as". Those are later specs.

Done means: as Amina I can open Brian's page by his handle, send a connection request, and Brian can accept it from a requests screen. I can follow a business, and a business can connect with another business. I can create circles, give them a private name, optionally switch on a member label, add and remove my accepted connections, and none of those people is ever told. I can create a business page, switch to it with the profile switcher, and act as it. All of it passes the type check, tests and the privacy, security and design reviews.

## Scope

**1. Public profile page (the minimum)**

* A route `/[handle]` in `(public)` that renders a profile by handle, for people and businesses. Signed out visitors can open it. It reads only public data through the existing policies and functions. Do not re implement visibility in TypeScript (privacy.md rule 2).
* Show only: a name, the handle, the personal dot colour, the "what I do" tags, the public bio, and for a business its category and location. For the photo, use initials on the dot colour for now. Photo upload belongs to a later spec, so ask me before adding any upload.
* The header holds the relationship button (see area 2). Nothing else from `product.md` page sections is built here (no status, stories, vouches, writing or gallery).
* A missing handle and a handle that exists but cannot be shown must look identical (same page, same status code). `/[handle]` is a new top level route, so check it against the reserved handles list.
* Add the page to the sitemap only if it is public data. Confirm with me before indexing profiles, because people have not yet chosen to be listed.

**2. Connect, follow and answer requests**

All relationship writes go through the existing functions, never through direct table access (decision 003): `request_relationship`, `respond_to_connection`, `remove_relationship`, and reads through `my_relationships` and `relationship_counts`. Read their migration before writing any code, and map their error codes (`acting.not_allowed`, `relationship.exists`, `relationship.not_found`, `relationship.bad_transition`) to friendly translated messages through the existing Error_Map.

* On someone else's page, the button depends on who is acting and who the page belongs to:
  * person acting, person page: Connect, then Request sent (with Withdraw), Accept or Decline when they have asked me, then Connected (with Remove).
  * person acting, business page: Follow, then Following (with Unfollow).
  * business acting, business page: Connect, with the same states as above.
  * business acting, person page: no button at all. A business can never start a relationship with a person.
  * your own page, or a page you manage: no button. You can never connect with or follow a page you manage yourself.
  * signed out: a Sign in to connect prompt that returns here after sign in.
* A declined request must read as pending to the person who sent it (spec 00 requirement 8.19). Never tell someone they were declined.
* A requests screen at `/connections` in `(app)`: incoming requests with Accept and Decline, requests I sent with Withdraw, and my accepted connections (and for a business, its followers and who it follows). It always acts as the current acting profile.
* Public counts on the profile page come from `relationship_counts`, which exposes no ids, handles or names.
* Every action is performed as the acting profile. Validate the acting profile on the server with the existing helper, never trust the cookie.
* The navigation placeholder for connections becomes a real link. Add the new route to `network-only.ts` so the service worker never caches it.

**3. Circles**

Read the circles migration and the `circles`, `circle_members` and `item_circles` rules first. Circles are private and silent.

* A `/circles` screen in `(app)`, acting as the current profile: list my circles, create one, rename it, delete it.
* Each circle has a private name that only the owner ever sees, anywhere. Never put a private name in a page that another person can load, in a URL, or in a notification.
* The switch "Show a label to people in this circle" is off by default. Turning it on reveals a label field pre filled with the private name, which the owner can keep or change. The label is shown to members only while the switch is on. Follow product.md exactly and use the existing column grants.
* A circle detail screen: add and remove members. Only accepted connections can be added. For a business, followers can be added too. Show a friendly message if the database refuses someone, and never explain that a person is not allowed beyond "not a connection yet".
* One person can be in many circles. Removing a connection removes them from every circle (the database trigger does this; show the effect, do not duplicate the logic).
* Nobody is ever told which circles they are in. Nothing in this spec may send, show or store anything to the member about a circle membership. Check this explicitly in the privacy review.
* Businesses get the built in audience called all followers, which is not a hand picked circle. Read how spec 00 implemented it. Show it in the circles screen as a fixed, non editable entry for a business, and do not let a business owner try to add followers one by one to it. If spec 00 did not create it as a real row, raise this before designing.
* There is nothing to share to a circle yet (stories, vouches and gallery come later), so the circles screen only manages circles and members. Say so on the screen in a short, friendly line.

**4. Business pages**

* A create business flow at `/business/new` in `(app)`: name, handle (same validation and reserved list as people), category, location, a short bio, and a dot colour. Read `business_details` and the profile insert policy and triggers (`profiles_business_has_owner`, `profiles_after_insert`) and use exactly that path, so the creator becomes the owner manager. Show database errors as friendly translated messages.
* An edit screen for the same fields, reachable only when acting as that business.
* The profile switcher already lists managed businesses. After creation, switch to the new business and land on its page.
* Adding other people as managers is out of scope. `add_profile_manager` exists, but choosing a person needs search (spec 04). Do not build it.
* Opening hours exist in the schema. Ask me whether to include them now or leave them for a later polish spec.

**5. English and Swahili**

* Every string in English and Swahili with identical keys (the parity hook checks it). Natural Swahili. List all new Swahili strings in the pull request so I can review them. The second native speaker check still applies before launch.

**6. Security and privacy baseline**

* Validate every input with Zod on the server: handles, circle names, labels, ids (uuid), relationship ids. Server actions only for writes. Generic error messages to users.
* No new `NEXT_PUBLIC_` variable. No secret key outside `admin.ts`.
* Any new top level route (`connections`, `circles`, `business`, and any other) must be a reserved handle. Add a migration, and extend the pgTAP count in `01_schema.test.sql` and `17_terms_acceptances.test.sql` as in spec 01. `src/lib/supabase/reserved-handles.test.ts` must pass.
* Signed in pages stay `Cache-Control: private, no-store` and out of the service worker cache.
* Do not add database migrations unless you find a real gap. If you do, tell me before applying it and add a pgTAP test with it.

## Things only I can do

Write exact, numbered steps for each of these, then stop and ask me. Never invent a credential and never print one.

* Nothing is expected here. If you find something, list it before you continue.

## Tests

* Vitest unit tests: the Zod schemas, the mapping from each relationship error code to a message key, the function that decides which button to show for every acting and page combination (this is a pure function, test every row of the table in area 2, including the cases that must show no button), and the circle label rules (private name pre fill, label hidden while the switch is off).
* pgTAP only for any migration you add (the reserved handles, and anything else).
* Property test: only if you change relationships, circles or policies. If you do, run the affected properties. Otherwise do not run the property suite.
* Playwright smoke tests: `/[handle]` renders for a seeded demo person and a business, a missing handle looks identical to a hidden one, a signed out visitor sees the sign in prompt on the button, and `/connections`, `/circles` and `/business/new` redirect to sign in when signed out. A signed in end to end test of connect and accept is optional; do it only with a seeded demo login that exposes no secrets.
* Run `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, the pgTAP files you touched, and the advisors.

## Documents to update at the end

* `AGENTS.md` commands, if any changed.
* `PROGRESS.md`, `DEVLOG.md` (the build diary hook does this per task).
* `docs/ARCHITECTURE.md` current state, `docs/DATABASE.md` if you added a migration, `docs/SECURITY.md` for the new routes.
* `docs/decisions/009-...md` for any meaningful choice (for example how the relationship button is decided, or how all followers is represented).

## Reviews and pull request

Before the pull request, run `privacy-reviewer` (relationship actions, circles, the profile page, what an unauthenticated visitor can learn, the silence rule), `security-reviewer` (the new routes and server actions), and `design-reviewer` (screenshots of a profile page in every button state, the requests screen, the circles screens and the business create flow, in light and dark, at a phone width and a desktop width). Fix every Critical and High finding. Follow git.md: atomic Conventional Commits staged by path, push the branch, open the pull request with the required headings, then stop. I review and merge.

## How I want the spec written

* Requirements in EARS format, grouped by the numbered areas above, each with acceptance criteria.
* Run Analyze Requirements and resolve ambiguities with me before the design. Raise at least these: whether to index public profiles in the sitemap, profile photos now or later, opening hours now or later, how all followers is represented in the database, what a signed in person sees on a page they cannot fully view, and whether the profile page should live at `/[handle]` or `/@[handle]`.
* Design: the profile page data flow, the pure function that picks the relationship button, how each server action calls the relationship functions as the acting profile, the circle screens and their data, the business create path through the existing triggers, and how the silence rule is checked. Include correctness properties only where they are real invariants (for example: the button function never offers a business a way to start a relationship with a person; no circle private name is ever present in data returned for a viewer other than the owner).
* Tasks: small, ordered, each ending with passing checks. Order: branch, reserved handles migration, profile page, relationship button and actions, requests screen, circles list and detail, business create and edit, translations, tests, documents, reviews, pull request. Mark the tasks that need me.
* Follow the build diary and commit rules in structure.md and git.md.
