# 012: Validate the stand in viewer in the app and filter by circle on the client only
Date: 2 December 2026
Spec: 03-view-as (Requirements 4, 5, 6, 17)
## Context
`view_as` checks that the caller owns the page (`acts_as`, otherwise `PT403 view_as.not_owner`). It accepts any uuid as the stand in viewer. The privacy review of spec 00 noted this. A uuid that is not a connection or follower of the owner would simply behave as a stranger, but a free uuid in the URL is still an input the app should not trust, and the picker also needs circle names, which are private to the owner (privacy.md rule 5).
## Decision
**Validation.** `buildViewerOptions(rows, actingType)` builds the list of Eligible_Viewers from the owner's own `my_relationships` rows: accepted connections, plus incoming followers when the Acting_Profile is a business. Pending, declined, outgoing and (on a person page) incoming follow rows are dropped. Duplicates are removed, and the list is sorted by display name, then id. `resolveViewer(raw, options)` is pure:
- absent or `""` gives a stranger with no notice (the plain form sends `?viewer=` for "A stranger");
- a non string, an array (repeated parameter), a string that fails `uuidSchema`, or a uuid that matches no option gives a stranger with `invalid: true`;
- a uuid that matches an option returns that option object.
The id passed to `view_as` comes from `simulatedViewerId(viewer)`, which reads the matching option, never the raw string. A stranger passes `null`. The Acting_Profile's own id and the other managed profiles never appear in the list, because no relationship row names them.
**One notice.** Every invalid value falls back to "A stranger" with the same notice, whether the uuid matches nothing or a profile that is not eligible. The notice does not say which, so the URL cannot be used to test whether a profile exists or is related. If the relationships read fails, `view_as` is not called and the screen shows only a generic error and "Leave preview".
**Picker as a GET form.** The picker is a plain HTML `<form method="get" action="/view-as">` with a native `<select name="viewer">` and a submit button. It works without JavaScript, is one 44 px control, and only `viewer` ever reaches the URL. A second `<select>` has no `name` attribute, so it is never submitted.
**Circle filter.** `buildCircleFilter` runs on the server and sends the client only entries `{ key, label, memberIds }`. The key is positional (`c0`, `c1`, ...), the label is the owner's private name (or the translated "all followers"), and `memberIds` are members who are already Eligible_Viewers. For the all followers circle the members are the `follower` options, because the database stores no member rows for it. The narrowing of the viewer list happens in client state. No circle uuid goes to the browser, into a URL, a cookie, a form field or a request. Circle names and member rows are read in one module (`picker/picker-data.ts`), and `silence.test.ts` forbids circle fields outside `features/view-as/picker/`. If the circle reads fail, the picker is shown without the filter and the preview still works. The preview never names a circle to the simulated viewer: the banner shows only the viewer's display name.
## Consequences
- A tampered or stale `viewer` value cannot make the preview show anything a stranger could not see, and it cannot reveal anything about the relationship of an arbitrary uuid.
- Switching the Acting_Profile re-validates the value against the new profile's options, so a viewer valid for the old profile falls back to a stranger with the notice. This is intended.
- The private circle name leaves the server only inside the owner's own picker, which is only built for the owner.
- The filter has no deep link: a circle choice is lost on reload. Accepted, because putting a circle id in the URL would break the rule above.
- One extra read of `circle_members` for all ordinary circles at once, instead of one per circle.
