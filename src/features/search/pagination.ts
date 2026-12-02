import { PAGE_CAP, PAGE_SIZE, type SearchRequest } from "./params";

export type PageModel = {
  state: "first" | "middle" | "last" | "beyond";
  prevHref: string | null;
  nextHref: string | null;
};

export function searchHref(request: SearchRequest, page: number): string {
  const p = new URLSearchParams();
  p.set("q", request.query);
  if (request.type !== "all") p.set("type", request.type);
  if (request.city) p.set("city", request.city);
  if (page !== 1) p.set("page", String(page));
  return `/search?${p.toString()}`;
}

export function paginate(request: SearchRequest, rowCount: number): PageModel {
  const { page } = request;
  const prevHref = page > 1 ? searchHref(request, page - 1) : null;
  const nextHref =
    rowCount === PAGE_SIZE && page < PAGE_CAP ? searchHref(request, page + 1) : null;
  const state =
    page > 1 && rowCount === 0
      ? "beyond"
      : !nextHref
        ? "last"
        : page === 1
          ? "first"
          : "middle";
  return { state, prevHref, nextHref };
}
