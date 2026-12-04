import { CITIES } from "@/config/cities";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";
import { SearchBox } from "./search-box";

type Props = { lang: Lang; query?: string; type?: "all" | "person" | "business"; city?: string | null };

const selectClass =
  "min-h-11 w-full rounded-md border border-input bg-background px-3 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

export function SearchForm({ lang, query, type = "all", city }: Props) {
  return (
    <SearchBox lang={lang} defaultValue={query} compact>
      {/* Folded away so only the search field shows; open when a filter is in use. */}
      <details open={type !== "all" || !!city}>
        <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-pill px-4 text-sm glass-night">{t("search.filters", lang)}</summary>
      <div className="mt-2 grid grid-cols-1 gap-3 rounded-3xl p-3 glass sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label htmlFor="search-type">{t("search.type.label", lang)}</Label>
          <select id="search-type" name="type" defaultValue={type === "all" ? "" : type} className={selectClass}>
            <option value="">{t("search.type.all", lang)}</option>
            <option value="person">{t("search.type.person", lang)}</option>
            <option value="business">{t("search.type.business", lang)}</option>
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="search-city">{t("search.city.label", lang)}</Label>
          <select id="search-city" name="city" defaultValue={city ?? ""} className={selectClass}>
            <option value="">{t("search.city.any", lang)}</option>
            {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </div>
      </details>
    </SearchBox>
  );
}
