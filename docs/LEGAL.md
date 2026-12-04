# Pavio: legal and trust checklist

General information, not legal advice. A Kenyan lawyer should review the final documents. This is a trimmed version of the 39 item legal checklist in Dominic's resource sheet, kept to what applies to Pavio. The `legal-reviewer` agent reads this file.

## Decisions made

- Minimum age is 18 (`docs/decisions/004-minimum-age-18.md`). No date of birth is collected.
- No third party analytics, ad trackers or session replay. Essential cookies only (sign in session), so no cookie banner is planned.
- Fonts are self hosted through `next/font`.
- AI sends no private content (see `privacy.md` section 8). Pavio uses one AI provider through `src/lib/ai/`.
- Support contact: `support@pavio.world` (the mailbox still has to be created).

- **Profile visits are visible to the page owner (spec 07).** A signed in visit to a page is recorded under the viewing profile and shown to the page owner as a "viewed your page" notification, once per viewer, page and Nairobi day. Signed out visits, your own pages and prefetch requests are not recorded. The Privacy page says so for a person and for a business acted as, and `site.legal.privacyVersion` was bumped to 2026-12-03 so existing users accept it again (decision 029).
- **No "browse without being seen" switch in spec 07.** Dominic decided the first version has no way to visit pages without being recorded. Signed in visitors are always visible to the page owner, and the Privacy page is the only notice. Recorded in `docs/future-features.md`; revisit before scale.
- **Story viewers are visible to the story owner (spec 08).** Opening someone's story records the viewing profile in `story_views` (once per story), and the owner may see who viewed. The Privacy page says so and `site.legal.privacyVersion` is 2026-12-04, so existing users accept it again. Honest state: views are recorded, but no viewer list screen exists yet (`docs/future-features.md`), so the Privacy line is ahead of the feature. Signed out visits, the owner, View as and prefetch requests are not recorded.
## Open questions

- **Abuse reporting and blocking.** Pavio has gallery uploads and public pages, so users can post abusive content, and there is no way to report it or block a user. Decide before public launch. Blocking touches the relationship rules in `privacy.md`, so it needs its own spec.
- **Vouch text is public user content.** A vouch is free text written by one person about another, and a public vouch can be read by anyone. It falls under the same abuse and reporting gap as gallery uploads: there is no way to report a vouch yet, and a subject can only hide it from their own page, not delete or edit it. Cover this in the terms and in the abuse reporting spec.
- **Stories: retention and abuse (spec 08).** Expired stories disappear from every screen after 24 hours, but the row and its photo in `private-media` stay until the owner deletes the story (no deletion job; see item 7). `story_views` rows stay too, and go when the story is deleted. There is still no way to report or block a story or its poster (see the abuse reporting question above). Story photos are re-encoded and lose EXIF and location data.
- **Posts, photos and Updates are user content.** Spec 06 lets people publish posts (public), gallery photos and Update photos and text. They fall under the same abuse and reporting gap as vouches: no report button, no block, no takedown tool. Recommended Terms line (not added; the Terms page is not edited here): users confirm they own or may share what they upload, must not upload unlawful, abusive or other people's private images, and Pavio may remove content and accounts that break the rules, via `support@pavio.world`. Uploads are re-encoded and lose their EXIF and location data; say this in the privacy policy. Expired Updates stay in storage until the owner replaces or deletes them (no retention job yet, see item 7).
- **Operator.** Settled: Azan AI Limited, P.O. Box 19601 00100, Nairobi, Kenya, contact `support@pavio.world`. Both appear on the terms and privacy pages. The page text itself is still a draft until a lawyer reviews it.
- **AI provider.** Not chosen yet. Choose before writing the privacy policy, because it must name the provider, and check that provider's data use and training settings.
- **ODPC registration.** Check the Office of the Data Protection Commissioner's current rules for the company once it exists.

## Data inventory (verify against the code before relying on it)

| What | Where | Notes |
|---|---|---|
| Account email, profile, handle, bio, photos, circles, relationships, content, vouches | Supabase `pavio` project, region eu-west-1 (Ireland) | Stored outside Kenya |
| Profile views, search appearances, notifications | Supabase | Used for the "who viewed you" and "how often you appeared" notifications. A profile view stores the viewing profile, the viewed profile and the Nairobi day, and the page owner can see who viewed. A notification stores its type, actor, a small snapshot and read time. No retention limit yet (checklist item 7) |
| AI usage counts and cost per login | Supabase `ai_usage` | |
| Last.fm link | Supabase `lastfm_links`, Last.fm | Stretch, built last |
| Files | Supabase Storage (`public-media`, `private-media`) | |
| Sign in emails | Resend (Supabase SMTP) | Receives email addresses |
| Google sign in | Google | |
| Chat messages and `message_translations` | Supabase, then the AI provider for translation | Stretch. Messages would pass through the AI provider, so users must be told and able to turn it off |
| Business managers and group membership | Supabase `profile_managers`, `groups`, `group_members` | Personal data about who manages or belongs to what |
| IP addresses and request logs | Vercel and Supabase | Collected by the hosts, not by Pavio code |
| Hosting | Vercel | |
| AI theme requests | AI provider (to be chosen) | No private content sent |

## Checklist

Numbers match the sheet's Legal checklist tab. "Agent" means the coding agent can do it. "You" means a decision or action only Dominic can take.

### Before the submission (minimal)

| # | Check | Who | Status |
|---|---|---|---|
| 1 | Privacy policy from the data inventory above, naming Supabase, Vercel, Resend, Google, Last.fm and the AI provider, where data is stored, retention and how to exercise rights | Agent drafts, you check, lawyer reviews before scale | To do |
| 2 | Terms of service, including the 18+ rule and a takedown contact | Agent drafts, lawyer reviews | To do |
| 3 | Unticked sign up checkbox for the terms, privacy policy and the 18+ confirmation, with links | Agent | To do |
| 8 | Delete my account works end to end, including storage files. Export my data if time allows | Agent | Check. Storage files are not removed by database cascades |
| 35 | A contact for takedown and complaints (`support@pavio.world`) | You | To do |
| 38 | Say in the privacy policy that data is stored outside Kenya (Ireland) and name the other transfers | You, lawyer | To do |

### Before real users

| # | Check | Who | Status |
|---|---|---|---|
| 4 | Record acceptance of the terms: user, document version, timestamp | Agent | Done in spec 01: the `terms_acceptances` table records the login, document name, version and time. Onboarding writes it |
| 5 | Operator name, address and contact details | You | Done in spec 01: operator and contact shown on the terms and privacy pages (`legal.operatorValue`, `legal.contactValue`) |
| 6 | Collect only what is needed | Agent audits, you decide | To do |
| New | The privacy policy must say that people and businesses are findable in search by their name, what they do, public bio, category and city, before real users are admitted (spec 04 decision d). Pre-launch note, no code in spec 04 | You | To do |
| New | Decide the "show me in search" switch (`docs/future-features.md`) so people can opt out of search. Needs a migration and a re-run of Property 9. Can wait until after the 4 December 2026 submission | You decide, agent builds | To do |
| New | Say that search terms are sent in the URL and the hosting platform's logs may hold them | You | To do |
| 7 | Retention limits for expired stories and their files, story views, profile views, notifications and AI usage, with scheduled deletion. Specs 07 and 08 store profile views, notifications, expired stories, their files and story views with no deletion job, so all of them grow without limit | You decide, agent builds | Gap. Not decided |
| 9 | Do not allow the AI provider to train on user data. Check its settings | You | Open until a provider is chosen |
| New | One clean run of every property file in `tests/property/` (`*.property.test.ts`) before launch. Specs 02 to 05 skipped them to save time, so the privacy rules have only had their pgTAP and unit tests since spec 01. Run them one file at a time (the suite takes hours) and fix any failure before real users | You run, agent fixes | To do |
| New | A second native Swahili speaker checks every Swahili string before real users (Req 3.19). Dominic's review in spec 01 is the first check | You | To do |
| 14 | No dark patterns | Agent audits | To do |
| 19 | List every SDK, script and third party service and what it collects | Agent | To do |
| 20 | Accept the data processing agreements of Supabase, Vercel, Resend and the AI provider, and keep copies | You | To do |
| 22 | The 18+ rule is stated in the terms and checked at sign up | Agent | Decided |
| 24 | Colour contrast meets WCAG AA | Agent | `design-system.md` sets the rules |
| 25 | Alt text on meaningful images | Agent | Check that gallery and story images can carry it |
| 26 | Keyboard navigation and visible focus | Agent | To do |
| 27 | Image, font and code licences. Self host fonts | Agent audits, you confirm | To do |
| 28 | Open source licence report for dependencies | Agent | To do |
| 36 | ODPC registration for the company | You, lawyer | After incorporation |
| 37 | Breach notification plan. Report breaches to the ODPC within 72 hours | You | To do |

### Not applicable now

- 10 to 13: subscriptions, renewals, refunds and hidden fees (Pavio has no payments).
- 15 and 16: marketing consent and unsubscribe (only sign in and notification emails).
- 17 and 18: cookie banner and tracker blocking (no analytics). If analytics is ever added, this changes and the legal checklist is re-run.
- 21 and 39: sub processor page and impact assessment, until there are business customers or high risk processing.
- 23: labelling AI content. AI themes are styling, not content that could mislead. Chat translation (stretch) must say messages pass through an AI provider.
- 29 to 34: marketing claims. Do not use fake reviews or timers, claim certifications Pavio does not hold, or show logos without permission. Demo accounts and their vouches use invented people and must be labelled as demo.
