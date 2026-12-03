# Spec 08 Stories: new Swahili strings

For Dominic's review (task 14.4). Mark each "ok" or write a correction. Source: `git diff main -- src/config/strings/sw.ts`.
Placeholders `{n}` and `{name}` stay as written. Optional tasks 9 and 11 are not built, so there are no home row or viewer list strings.

| Key | English | Swahili | Review |
|---|---|---|---|
| legal.privacy.storyViewsHeading | Who sees your story views | Nani anaona ulitazama hadithi | |
| legal.privacy.storyViewsBody | If you watch someone's story, the owner of that story can see your name in their list of viewers. | Ukitazama hadithi ya mtu, mmiliki wa hadithi hiyo anaweza kuona jina lako kwenye orodha ya watazamaji wake. | |
| content.error.storyLimit | You can have at most 10 active stories. Wait for one to expire or delete one. | Unaweza kuwa na hadithi 10 tu zinazoendelea. Subiri moja iishe muda au ifute. | |
| content.error.storyEmpty | Add a photo or a line of text. | Weka picha au mstari wa maandishi. | |
| story.composer.title | New story | Hadithi mpya | |
| story.composer.photo | Photo (optional) | Picha (si lazima) | |
| story.composer.text | Text (optional) | Maandishi (si lazima) | |
| story.composer.left | {n} characters left | Herufi {n} zimebaki | |
| story.composer.background | Background | Mandharinyuma | |
| story.composer.post | Post story | Chapisha hadithi | |
| story.bg.paper | Paper | Karatasi | |
| story.bg.ink | Ink | Wino | |
| story.bg.dawn | Dawn | Alfajiri | |
| story.bg.dusk | Dusk | Jioni | |
| story.bg.moss | Moss | Kijani kibichi | |
| story.bg.clay | Clay | Udongo | |
| story.ring.unseen | New story from {name} | Hadithi mpya kutoka kwa {name} | |
| story.ring.seen | Story from {name}, already watched | Hadithi ya {name}, umeshaitazama | |
| story.card.imageAlt | Story photo by {name} | Picha ya hadithi ya {name} | |
| story.viewer.next | Next story | Hadithi inayofuata | |
| story.viewer.previous | Previous story | Hadithi iliyotangulia | |
| story.viewer.close | Close stories | Funga hadithi | |
| story.viewer.justNow | Just now | Sasa hivi | |
| story.viewer.unavailable | This story is not available. | Hadithi hii haipatikani. | |
| story.viewer.home | Back to home | Rudi mwanzo | |
| story.delete | Delete story | Futa hadithi | |
| story.deleteConfirm | Delete this story? This cannot be undone. | Futa hadithi hii? Huwezi kuirejesha. | |

## Checks

- Noun class agreement: "hadithi" is class 9/10 (N class). Its adjectives and verbs agree: "mpya", "inayofuata", "iliyotangulia", "haipatikani", "zinazoendelea" (plural), "iishe", "ifute", "Futa hadithi hii". All agree.
- The 10 story limit uses the plural "hadithi 10 ... zinazoendelea", which agrees.
- The Swahili for "Herufi {n} zimebaki" agrees with plural "herufi" (class 10).
- Existing keys reused (not new): `viewAs.story.onlyForYou`, `viewAs.story.sharedWithYou`.
- No component hard codes interface text. Two page `metadata` titles hard coded "Pavio"; changed to `site.name`.
- 360 px check: unchecked. No dev server or viewer was available in this task.
