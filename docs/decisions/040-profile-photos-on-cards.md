# 040: Profile photos on cards and profiles

## Context

Spec 04 said result cards show initials and never render `avatar_path`. Dominic's design shows a photo on person cards and profiles, and he asked for sample photos on 4 December.

## Decision

A profile photo is shown on result cards, the profile header, Home and the "Me" button when `avatar_path` is a three part `<profile id>/avatar/<file>` path in `public-media`. Anything else falls back to initials, and the raw path is never rendered. This replaces spec 04's "no photos in results" (introduction and Requirement 7.4) for these places; the spec file itself is not edited.

## Consequences

There is still no way for a person to upload a photo. Only the demo seed sets one. Vouch cards, the story viewer and notifications still show initials.
