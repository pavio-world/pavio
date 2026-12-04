# Future features

Features we agreed are worth building but left out of the current specs. Each entry says what it is, why it matters, and what it would change, so a later spec can pick it up without starting from scratch.

## Blogging

Blog posts are `writing` items in `content_items`. Their title, body and optional cover image live in `details`, and they are always public. The three features below build on that.

### Drafts

**What:** A post can be saved without being published. A draft is visible only to its owner. It does not appear on the profile page, in `view_as`, in `page_items` or anywhere else until the owner presses Publish. A published post can be unpublished, which turns it back into a draft without deleting it.

**Why:** Without drafts, every save is public at once, so a half written post is visible to anyone who opens the page. People who blog expect to write over several sittings.

**Database change:**
* Add `published_at timestamptz` to writing items: either a nullable column on `content_items` that is only used by writing, or a `published_at` field in `details`. A column is easier to index and to check.
* A check that only `writing` items may have a `published_at`.
* One new rule in `private.can_view`: a writing item with no `published_at` is visible only to its owner. The owner rule already comes first, so only the other viewers change.
* An RPC or a granted column so the owner can publish and unpublish.

**Tests:** a draft is invisible to a connection, a circle member, a stranger and a signed out visitor; it becomes public on publish; it disappears again on unpublish; `view_as` never shows a draft.

### Slugs

**What:** A readable address for each post, such as `pavio.world/amina/five-kenyan-breakfasts`, instead of `pavio.world/p/<id>`.

**Why:** Readable links are easier to share and look better in link previews and search results.

**Database change:**
* A `slug` for writing items, as a column or a field in `details`.
* Format check: lowercase letters, numbers and single hyphens between words, up to about 80 characters.
* Unique per owner, so two people can each have `my-first-post`.
* Generated from the title when the post is first published. After that it stays fixed unless the owner changes it, so shared links keep working.
* Optional later: keep old slugs so a renamed post still opens from its old link.

**Tests:** format rules; the same slug is rejected twice for one owner and allowed for two owners; the slug is not exposed for a draft to anyone but the owner.

### Tags

**What:** Topic tags on a blog post, such as `nutrition`, `breakfast`, `fintech`, so readers can see what a post is about and find other posts on the same topic.

**Why:** Tags make an owner's posts browsable and give a later post search something to work with. They follow the same idea as the profile's "what I do" tags.

**Database change:**
* A `tags text[]` on writing items, as a field in `details` or a column, reusing `private.tags_valid` (lowercase, trimmed, at most 20 tags, each 1 to 40 characters) and the same normalisation as `profiles.what_i_do`.
* A GIN index if posts are ever searched or listed by tag.

**Tests:** normalisation (case, spaces, duplicates); limits; a draft's tags are never visible to anyone but the owner.

## Blogging after spec 06
Spec 06 built posts without these three: a post is public the moment it is saved, its address is `/p/<id>`, and it has no tags. Drafts, slugs and tags stay as described above. The post page, editor and Blog tab now exist, so a later spec only adds the migration and the fields to the form. Slugs would keep `/p/<id>` working as a redirect.

## Where these fit

All three are small, and they touch only writing items. They fit best in the spec that builds the blog screens (the post list on the profile page, the post page and the editor), done as one migration with its pgTAP tests.

If blogging grows further (comments, post search, series), consider moving writing to its own side table, `writing_posts`, with real columns, linked one to one to `content_items`. That keeps `can_view` and circle links in one place while giving blog posts proper columns.

## Removing or blocking a follower

**What:** A business owner can remove a follower from the business page, and can block a person so they cannot follow again.

**Why:** Today only the follower can end a Follow (Spec 00 Req 8.14). A business owner has no way to remove an unwanted follower, such as a spammer or someone who harasses the business. Spec 02 builds no remove follower or block action.

**Database change:**
* A way for the business side to end a Follow, through the relationship functions (decision 003), checked with `acts_as` on the business profile.
* For blocking, a place to record the block (a status on `relationships` or a small `blocks` table) and a check in the follow function that rejects a blocked person.
* The follower is not told. This matches the silence rule in `privacy.md`.

**Tests:** a business owner can remove a follower; a manager of another business cannot; the removed person cannot see anything that needed the follow; a blocked person cannot follow again; the follower receives no notification.

## Search and directory follow ups (spec 04 decisions)
**Indexable profile pages (decision c).** Profile pages stay `noindex` and out of the sitemap. A later opt in lets a person or business allow indexing and a sitemap entry. It needs a per profile setting and a migration.
**A "show me in search" switch (decision d).** Not built in spec 04. People are findable by their public fields. A switch lets someone leave search. It needs a migration, a change to the search function and a re-run of the Property 9 test. Dominic confirmed it can wait until after the 4 December 2026 submission. See the launch checklist in `docs/LEGAL.md`.
**A "Connected" badge on results (decision e).** Not built. It needs a separate read of the searcher's own relationships, which the search function does not expose.

## Vouch follow ups (spec 05)

**A subject declining a vouch (decision NQ-4).** Today the subject can only hide a received vouch from their own page, and the author is not told. A decline would let the subject refuse a vouch before it is shown. It needs a status on `vouches`, a change to the Vouch_Button and a decision on whether the author is told (silence says no).

**A batch audience read.** The edit screen reads one vouch's audience at a time. A single read for many vouches would help if `/vouches` ever shows audiences in the list. It needs a function that returns audiences for a set of ids through the same `can_view` rules.

**Chunking the card profile read.** `getCardProfiles` passes every id in the URL of one `.in()` call, which is fine for about 150 uuids (one page of cards). If a page can ever show more, split the ids into chunks of about 100.

## Profile page layout polish

**What:** After the functional specs are done, match the profile page to the mockup `docs/kiro-prompts/assets/06-profile-tabs.png`. Spec 06 builds the structure (header, Update card, four tabs, sections) with plain screens. This pass changes only the look.

**Parts and what each needs:**
* **Cover banner and header card (glass effect):** a cover image already exists (`public-media`, kind `cover`); needs styling only.
* **Verified tick:** nothing in the Database. Needs a verification model first.
* **Online dot:** nothing in the Database. Needs presence tracking and a privacy decision (it would reveal activity).
* **Contact button:** nothing in the Database. Needs contact details with an audience.
* **Connections count:** `getRelationshipCounts` exists (Spec 02).
* **Mutual connections avatars:** needs a function that returns mutuals without revealing circles or hidden relationships.
* **"Vouched for by" avatars:** needs a public read of featured public vouches about the profile (Spec 05 has the data); decide on silence for hidden vouches.
* **Message button:** chat (stretch, spec 12).
* **Update card styling:** data exists after Spec 06 (photo, place, time left).
* **Listen In card:** Last.fm activity (spec 13).
* **Tab bar and gallery grid:** built in Spec 06; polish only.
* **Bottom navigation, five items (home, search, messages, notifications, profile):** needs the notifications screen (spec 07) and messages (spec 12) to exist; replaces the shell links.

## Notification follow ups (spec 07)

* **Repeat notifications:** follow, unfollow, follow again (and request, cancel, request again) each create a new unread notification. Decision 033 keeps this for now. Options to revisit: one unread notification per actor, recipient and type; a time window; a rate limit on relationship changes.
* **Email and push notifications:** spec 07 has the in app screen and the header count only. Email (Resend) and web push for the same six types are not built. Needs a consent and unsubscribe design first (`docs/LEGAL.md` items 15 and 16).
* **Browse without being seen:** a switch so a signed in person can visit pages without being recorded as a viewer. Not in spec 07, so every signed in visit is visible to the page owner. Needs a migration and a change to the Privacy line.
* **Retention for profile views and notifications:** no deletion job exists. Dominic decides the limits (`docs/LEGAL.md` item 7), then an agent builds a scheduled delete.

## Story follow ups (spec 08)

Built in spec 08: composer, viewer, profile ring, delete, view recording, the View as renderer. Everything below is not built.

**Cut from spec 08 (optional tasks):**
* **Home story row (task 9).** A row above `/home` with an Add story entry, your own ring, then people you follow or are connected to (unseen first, capped at 20). The design is in `.kiro/specs/08-stories/design.md`. Needs no migration. The data helpers `getHomeStoryRowData` and `buildHomeStoryRow` already exist with tests; only the component and the `/home` wiring are missing. Today the only entry points are a profile ring and the composer link.
* **Viewer list UI (task 11).** Views are already recorded. The owner needs a count and a list of who viewed, readable by the owner only. The Privacy page already says viewers are visible to the owner, so build this before real users. No migration needed if it reads `story_views` as the owner.
* **Change the audience after posting (task 13.2).** Owner control calling `set_item_audience` as the Acting_Profile. Today a story's audience is fixed at posting; delete and repost.
* **Auto advance with progress bars and a pause control (task 13.1).** Must stop under `prefers-reduced-motion`.
* **Optional property tests:** 2.5 expiry boundary, 2.6 uniform active filtering, 2.7 story detail validation, 2.8 the cap of 10, 2.9 view recording decision, 8.2 acting as one profile, 8.3 no hint for a story the viewer may not see, 11.3 owner only viewer list (only if task 11 is built), 12.3 the Preview shows what `view_as` returned. Example tests cover each of these today.

**Ideas not in any spec:**
* **Video stories.**
* **Replies to a story.** Needs a decision on who is told, because silence applies.
* **Story archive.** Keep a person's expired stories visible to them.
* **Deleting expired story files.** Expired stories and their `private-media` files stay in storage until the owner deletes them. A scheduled job would remove both after a retention period Dominic sets (`docs/LEGAL.md` item 7).

