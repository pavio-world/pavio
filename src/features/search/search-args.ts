import { PAGE_SIZE, type SearchRequest } from "./params";

export function buildSearchArgs(request: SearchRequest, searcher: string | null) {
  return {
    p_query: request.query,
    p_limit: PAGE_SIZE,
    p_offset: (request.page - 1) * PAGE_SIZE,
    ...(request.type !== "all" && { p_type: request.type }),
    ...(request.city && { p_city: request.city }),
    ...(searcher && { p_searcher: searcher }),
  };
}
