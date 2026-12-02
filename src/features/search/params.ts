import { z } from "zod";
import { CITIES, type City } from "@/config/cities";
import { normaliseQuery } from "./normalise-query";

export const PAGE_SIZE = 20;
export const PAGE_CAP = 50;

export type SearchRequest = {
  query: string;
  type: "all" | "person" | "business";
  city: City | null;
  page: number;
  touched: boolean;
};

type Raw = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const querySchema = z.string().transform(normaliseQuery).catch("");
const typeSchema = z.enum(["person", "business"]).catch("all" as never);
const citySchema = z
  .string()
  .transform((s) => Array.from(s.trim()).slice(0, 60).join(""))
  .pipe(z.enum(CITIES))
  .nullable()
  .catch(null);
const pageSchema = z
  .string()
  .regex(/^\d{1,3}$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(PAGE_CAP))
  .catch(1);

export function parseSearchParams(raw: Raw): SearchRequest {
  const q = first(raw?.q);
  const type = first(raw?.type);
  const city = first(raw?.city);
  const page = first(raw?.page);
  return {
    query: querySchema.parse(q ?? ""),
    type: (type === undefined ? "all" : typeSchema.parse(type)) as SearchRequest["type"],
    city: city === undefined ? null : citySchema.parse(city),
    page: page === undefined ? 1 : pageSchema.parse(page),
    touched: [q, type, city, page].some((v) => v !== undefined),
  };
}
