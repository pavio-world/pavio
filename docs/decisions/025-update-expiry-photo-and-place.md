# 025: Update expiry, photo and place
Date: 2 December 2026
Spec: 06-writing-gallery-status (Requirements 7, 8, 9)
## Context
The `status` line was a short text with no end. Spec 00 Requirement 11.14 said a status has no automatic expiry. The Update now carries an optional photo, a place and an expiry, and the Database has two insert paths (`create_content_item` and a direct granted insert), so every rule must live in the trigger and the constraints.
## Decision
1. **This reverses Spec 00 Requirement 11.14 for `status` only.** Stories stay exactly 24 hours. Every other content type still has no expiry.
2. **Presets only:** 24 hours (default), 3 days, 1 week, 2 weeks, or none. The App passes `details.expires_in` (`24h`, `3d`, `1w`, `2w`); absent means no expiry. The largest possible expiry is 14 days.
3. **The Database computes the expiry.** `private.status_expires_at(created_at, details)` is called by `private.content_items_before_write`. An API caller cannot write or extend `expires_at` (no column grant, and the update branch keeps the old value).
4. **Constraint swap.** `content_items_story_expiry` is replaced by `content_items_expiry_by_type`: a story needs an expiry, a status may have one, anything else must not.
5. **Details rules.** `status` accepts `image_path` (three parts, second part `status`) and `place` (1 to 80 characters). `private.media_kind_allowed` lets `private-media` take kind `status`. The storage select policy already matches `image_path`, so a status photo is readable by exactly the viewers `can_view` allows, and by nobody but the owner after expiry.
6. **No scheduled cleanup.** An expired Update stays as a row, and the owner sees it marked "Expired" with a "Set a new Update" button. Its photo file is deleted when the owner replaces or clears the Update. A cron job cannot delete storage objects from SQL, and a cron route would need the secret key, which `privacy.md` limits to two places.
7. **No notification** is created when an Update is created, replaced or deleted.
## Consequences
- An expired, unreplaced Update photo remains in the owner's private folder, readable only by the owner. This is a deliberate limit.
- Changing the preset list means a new migration (the set is closed in `content_details_valid`).
- The optional function parameter for an expiry was not added, so "both supplied" cannot occur.
- The migration was shown to Dominic before it was applied. Rollback is a new forward migration.
