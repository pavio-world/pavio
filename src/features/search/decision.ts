import { hasMinLength } from "./normalise-query";
import type { SearchRequest } from "./params";

// An empty query browses the directory; a typed query needs the minimum length.
export const shouldRunSearch = (query: string, isPrefetch: boolean): boolean =>
  !isPrefetch && (query === "" || hasMinLength(query));

export function searchMode(request: SearchRequest, isPrefetch: boolean): "empty" | "hint" | "run" {
  if (shouldRunSearch(request.query, isPrefetch)) return "run";
  return request.touched && !isPrefetch ? "hint" : "empty";
}

export const isPrefetchRequest = (h: Pick<Headers, "has" | "get">): boolean =>
  h.has("next-router-prefetch") || h.get("purpose") === "prefetch";
