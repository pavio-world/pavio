import { hasMinLength } from "./normalise-query";
import type { SearchRequest } from "./params";

export const shouldRunSearch = (query: string, isPrefetch: boolean): boolean =>
  !isPrefetch && hasMinLength(query);

export function searchMode(request: SearchRequest, isPrefetch: boolean): "empty" | "hint" | "run" {
  if (shouldRunSearch(request.query, isPrefetch)) return "run";
  return request.touched && !isPrefetch ? "hint" : "empty";
}

export const isPrefetchRequest = (h: Pick<Headers, "has" | "get">): boolean =>
  h.has("next-router-prefetch") || h.get("purpose") === "prefetch";
