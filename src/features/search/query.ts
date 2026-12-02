import "server-only";
import { createClient } from "@/lib/supabase/server";
import { logDbError, mapDbError } from "@/lib/supabase/errors";
import { shouldRunSearch } from "./decision";
import { buildSearchArgs } from "./search-args";
import type { SearchRequest } from "./params";
import type { SearchRow } from "./types";

export type SearchResult =
  | { ok: true; rows: SearchRow[] }
  | { ok: false; kind: "badPage" | "generic" };

// The only caller of search_directory. Re-checks the minimum length so a short query never reaches the database.
export async function runSearch(
  request: SearchRequest,
  searcher: string | null,
): Promise<SearchResult> {
  if (!shouldRunSearch(request.query, false)) return { ok: true, rows: [] };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "search_directory",
    buildSearchArgs(request, searcher),
  );
  if (error) {
    logDbError("search.query", error);
    const mapped = mapDbError(error);
    return {
      ok: false,
      kind:
        mapped.kind === "message" && mapped.key === "search.error.badPage"
          ? "badPage"
          : "generic",
    };
  }
  return { ok: true, rows: data ?? [] };
}
