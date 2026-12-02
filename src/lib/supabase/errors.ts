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
  ["PT403", "view_as.not_owner", { kind: "message", key: "viewAs.error.notOwner" }],
  ["23514", "profiles_what_i_do_valid", { kind: "field", field: "tags", key: "edit.error.tags" }],
];

// Maps a Postgres or PostgREST error to a string key. Never returns database text.
export function mapDbError(error: DbError): DbErrorResult {
  const code = error?.code;
  const message = error?.message ?? "";
  const row = ROWS.find(([c, text]) => c === code && message.includes(text));
  return row ? row[2] : generic;
}

// Logs the scope and the error code only. error.message can hold user data.
export function logDbError(scope: string, error: DbError): void {
  console.error(`[db] ${scope}`, error?.code ?? "unknown");
}
