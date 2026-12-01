import type { StringKey } from "@/lib/i18n";

export type DbErrorResult =
  | { kind: "field"; key: StringKey }
  | { kind: "redirectHome" }
  | { kind: "generic"; key: StringKey };

type DbError = { code?: string; message?: string } | null | undefined;

const generic: DbErrorResult = { kind: "generic", key: "error.generic" };

// Maps a Postgres or PostgREST error to a string key. Never returns database text.
export function mapDbError(error: DbError): DbErrorResult {
  const code = error?.code;
  const message = error?.message ?? "";
  if (code === "PT422" && message.includes("profile.handle_reserved")) {
    return { kind: "field", key: "onboarding.handleTaken" };
  }
  if (code === "23505") {
    if (message.includes("profiles_handle_uq")) return { kind: "field", key: "onboarding.handleTaken" };
    if (message.includes("profiles_owner_user_uq")) return { kind: "redirectHome" };
  }
  if (code === "23514" && message.includes("profiles_handle_format")) {
    return { kind: "field", key: "onboarding.handleInvalid" };
  }
  return generic;
}
