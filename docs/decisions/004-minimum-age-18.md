# 004: Minimum age is 18

Date: 30 November 2026

## Context

Pavio is a social profile app with a public directory of people and businesses. Most large social platforms set a minimum age of 13, which comes from US law. Kenya's Data Protection Act requires a parent or guardian's consent before processing a child's personal data, and the Children's Act treats anyone under 18 as a child. Verifiable parental consent and age verification cannot be built before the Kiroween deadline. The rule is about personal data, not content.

## Decision

Pavio is for people aged 18 and over. The terms say so, and sign up requires an unticked checkbox confirming the person is at least 18. No date of birth is collected.

## Consequences

- Teenagers cannot use Pavio. This is accepted for now.
- A checkbox is a statement, not verification. Ask a Kenyan lawyer whether it is enough before Pavio grows.
- The privacy policy and terms must state the age rule. If the rule changes later, a new decision record is needed and the legal checklist is re-run.
