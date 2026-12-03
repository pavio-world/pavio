import type { StringKey } from "@/lib/i18n";

export type DbErrorResult =
  | { kind: "field"; field: string; key: StringKey }
  | { kind: "message"; key: StringKey }
  | { kind: "alreadyDone" }
  | { kind: "redirectHome" }
  | { kind: "generic"; key: StringKey };

type DbError = { code?: string; message?: string } | null | undefined;

const generic: DbErrorResult = { kind: "generic", key: "error.generic" };
const notAllowed: DbErrorResult = { kind: "message", key: "relationship.error.notAllowed" };
const gone: DbErrorResult = { kind: "message", key: "relationship.error.gone" };
const handleTaken: DbErrorResult = { kind: "field", field: "handle", key: "onboarding.handleTaken" };
const labelInvalid: DbErrorResult = { kind: "field", field: "memberLabel", key: "circles.error.labelInvalid" };
const notConnected: DbErrorResult = { kind: "message", key: "circles.error.notConnected" };

const vouchNotAllowed: DbErrorResult = { kind: "message", key: "vouch.error.notAllowed" };
const vouchGone: DbErrorResult = { kind: "message", key: "vouch.error.gone" };
const top8Changed: DbErrorResult = { kind: "message", key: "vouch.error.top8Changed" };

export type ErrorScope = "relationship" | "vouch" | "content";

const contentInvalid: DbErrorResult = { kind: "message", key: "content.error.invalid" };
const contentCircles: DbErrorResult = { kind: "message", key: "content.error.circlesRequired" };

// Searched first for the content scope (posts, photos, updates).
const CONTENT_OVERRIDES: [code: string, text: string, result: DbErrorResult][] = [
  ["PT403", "acting.not_allowed", { kind: "message", key: "content.error.notAllowed" }],
  ["PT404", "content.not_found", { kind: "message", key: "content.error.gone" }],
  ["PT422", "content.circles_required", contentCircles],
  ["PT422", "audience.circle_not_owned", contentCircles],
  ["PT422", "content.immutable", generic],
  ["23514", "content_items_details_valid", contentInvalid],
  ["23514", "content_items_image_path_owner", contentInvalid],
  ["23514", "content_items_cover_image_path_owner", contentInvalid],
  ["23505", "content_items_one_status_uq", generic],
];

// Searched first for the vouch scope: a vouch is not a relationship, so its wording differs.
const VOUCH_OVERRIDES: [code: string, text: string, result: DbErrorResult][] = [
  ["PT403", "acting.not_allowed", vouchNotAllowed],
];

// code, then a substring of the message or constraint name. First match wins.
const ROWS: [code: string, text: string, result: DbErrorResult][] = [
  ["PT403", "acting.not_allowed", notAllowed],
  ["PT403", "relationship.only_target_responds", notAllowed],
  ["PT422", "relationship.self", notAllowed],
  ["PT422", "relationship.managed_page", notAllowed],
  ["PT422", "relationship.business_to_person", notAllowed],
  ["PT422", "relationship.follow_shape", notAllowed],
  ["PT422", "relationship.connection_shape", notAllowed],
  ["PT409", "relationship.exists", { kind: "message", key: "relationship.error.exists" }],
  ["PT404", "relationship.not_found", gone],
  ["PT404", "relationship.profile_not_found", gone],
  ["PT422", "relationship.bad_transition", { kind: "message", key: "relationship.error.changed" }],
  ["23505", "circles_owner_name_uq", { kind: "field", field: "privateName", key: "circles.error.nameTaken" }],
  ["PT422", "circle.label_required", labelInvalid],
  ["23514", "circles_member_label_length", labelInvalid],
  ["23514", "circles_label_when_shown", labelInvalid],
  ["PT422", "circle.member_not_connected", notConnected],
  ["PT422", "circle.self", notConnected],
  ["23505", "circle_members_circle_member_key", { kind: "alreadyDone" }],
  ["PT422", "circle.all_followers_fixed", generic],
  ["PT403", "business.must_act_as_person", { kind: "message", key: "business.error.mustActAsPerson" }],
  ["PT422", "business.limit_reached", { kind: "message", key: "business.error.limitReached" }],
  ["PT422", "profile.handle_reserved", handleTaken],
  ["23505", "profiles_handle_uq", handleTaken],
  ["23505", "profiles_owner_user_uq", { kind: "redirectHome" }],
  ["23514", "profiles_handle_format", { kind: "field", field: "handle", key: "onboarding.handleInvalid" }],
  ["23514", "profiles_display_name_length", { kind: "field", field: "displayName", key: "onboarding.displayNameInvalid" }],
  ["23514", "profiles_bio_length", { kind: "field", field: "bio", key: "profile.error.bioLength" }],
  ["23514", "profiles_city_length", { kind: "field", field: "city", key: "business.error.cityLength" }],
  ["23514", "business_details_category_length", { kind: "field", field: "category", key: "business.error.categoryLength" }],
  ["PT422", "search.bad_page", { kind: "message", key: "search.error.badPage" }],
  ["PT422", "vouch.self", vouchNotAllowed],
  ["PT422", "vouch.managed_page", vouchNotAllowed],
  ["PT422", "vouch.business_to_person", vouchNotAllowed],
  ["PT422", "vouch.not_eligible", vouchNotAllowed],
  ["PT403", "vouch.author_only", vouchNotAllowed],
  ["PT403", "vouch.subject_only", vouchNotAllowed],
  ["23505", "vouches_author_subject_key", { kind: "message", key: "vouch.error.exists" }],
  ["23514", "vouches_body_length", { kind: "message", key: "vouch.error.bodyLength" }],
  ["PT422", "content.circles_required", { kind: "message", key: "vouch.error.circlesRequired" }],
  ["PT422", "audience.circle_not_owned", vouchGone],
  ["PT404", "content.not_found", vouchGone],
  ["PT422", "vouch.top8_full", { kind: "message", key: "vouch.error.top8Full" }],
  ["PT422", "vouch.top8_duplicate", top8Changed],
  ["PT422", "vouch.top8_not_author", top8Changed],
  ["23505", "vouches_top8_uq", top8Changed],
  ["PT403", "view_as.not_owner", { kind: "message", key: "viewAs.error.notOwner" }],
  ["23514", "profiles_what_i_do_valid", { kind: "field", field: "tags", key: "edit.error.tags" }],
];

// Maps a Postgres or PostgREST error to a string key. Never returns database text.
export function mapDbError(error: DbError, scope: ErrorScope = "relationship"): DbErrorResult {
  const code = error?.code;
  const message = error?.message ?? "";
  const table =
    scope === "vouch" ? [...VOUCH_OVERRIDES, ...ROWS] : scope === "content" ? [...CONTENT_OVERRIDES, ...ROWS] : ROWS;
  const row = table.find(([c, text]) => c === code && message.includes(text));
  return row ? row[2] : generic;
}

// Logs the scope and the error code only. error.message can hold user data.
export function logDbError(scope: string, error: DbError): void {
  console.error(`[db] ${scope}`, error?.code ?? "unknown");
}
