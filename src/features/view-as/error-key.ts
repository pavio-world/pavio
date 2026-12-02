import type { StringKey } from "@/lib/i18n";
import { mapDbError } from "@/lib/supabase/errors";

// Returns a string key for a view_as error. Never returns database text.
export function viewAsErrorKey(error: { code?: string; message?: string } | null | undefined): StringKey {
  const result = mapDbError(error);
  return result.kind === "alreadyDone" || result.kind === "redirectHome" ? "error.generic" : result.key;
}
