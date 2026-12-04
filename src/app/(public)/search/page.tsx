import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { getActingContext } from "@/features/acting-as/helper";
import { BackHomeLink } from "@/features/search/back-home-link";
import { isPrefetchRequest, searchMode } from "@/features/search/decision";
import { Pager } from "@/features/search/pager";
import { paginate, searchHref } from "@/features/search/pagination";
import { parseSearchParams } from "@/features/search/params";
import { runSearch } from "@/features/search/query";
import { ResultList } from "@/features/search/result-list";
import { SearchForm } from "@/features/search/search-form";
import { searcherIdOf } from "@/features/search/searcher";
import { readSignedIn } from "@/features/search/signed-in";
import { SuggestionsRow } from "@/features/search/suggestions-row";
import { t } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { getInterfaceLanguage } from "@/lib/i18n/server";


type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const [raw, lang] = await Promise.all([searchParams, getInterfaceLanguage()]);
  const { query } = parseSearchParams(raw);
  const name = t("search.title", lang);
  return pageMetadata({ title: query ? `${name}: ${query}` : name, path: "/search", lang, robots: { index: false, follow: false } });
}
export default async function SearchPage({ searchParams }: Props) {
  const [raw, h, lang, signedIn] = await Promise.all([searchParams, headers(), getInterfaceLanguage(), readSignedIn()]);
  const request = parseSearchParams(raw);
  const mode = searchMode(request, isPrefetchRequest(h));
  const result = mode === "run" ? await runSearch(request, searcherIdOf(await getActingContext())) : null;

  const cls = "inline-flex min-h-11 items-center rounded-pill border border-border px-4 text-sm";
  const browsing = request.query === "";
  let body = null;
  if (mode === "empty") body = <SuggestionsRow lang={lang} />;
  else if (mode === "hint") body = <p className="text-muted-foreground">{t("search.hint.short", lang)}</p>;
  else if (result && !result.ok) {
    body = (
      <div className="flex flex-col items-start gap-3">
        <p role="alert">{t(result.kind === "badPage" ? "search.error.badPage" : "error.generic", lang)}</p>
        <Link href={searchHref(request, request.page)} prefetch={false} className={cls}>{t("error.retry", lang)}</Link>
      </div>
    );
  } else if (result?.ok && result.rows.length === 0) {
    const { prevHref } = paginate(request, 0);
    body = request.page === 1 ? (
      <div className="flex flex-col gap-1">
        <p className="font-medium">{t("search.none.title", lang)}</p>
        <p className="text-muted-foreground">{t("search.none.body", lang)}</p>
      </div>
    ) : (
      <div className="flex flex-col items-start gap-3">
        <p>{t("search.noMore", lang)}</p>
        {prevHref && <Link href={prevHref} prefetch={false} className={cls}>{t("search.prev", lang)}</Link>}
      </div>
    );
  } else if (result?.ok) {
    body = (
      <div className="flex flex-col gap-4">
        {browsing && request.type === "all" && <SuggestionsRow lang={lang} />}
        <h2 className="font-heading text-xl break-words">
          {browsing ? t(`search.browse.${request.type}`, lang) : <>{t("search.results.for", lang)} “{request.query}”</>}
        </h2>
        <p className="text-sm">
          {t("search.results.onPage", lang)}: {result.rows.length}. {t("search.page", lang)} {request.page}
        </p>
        <ResultList rows={result.rows} lang={lang} />
        <Pager request={request} rowCount={result.rows.length} lang={lang} />
      </div>
    );
  }

  return (
    <main data-bare className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4">
      <h1 className="sr-only">{t("search.title", lang)}</h1>
      {/* Hidden on desktop when the navigation already has the search field (globals.css). */}
      <div className="page-search flex flex-col gap-2">
        <BackHomeLink signedIn={signedIn} lang={lang} />
        <SearchForm lang={lang} query={request.query} type={request.type} city={request.city} />
      </div>
      {/* Cards stand on their own, each its own piece of glass. Messages still need a panel to be readable. */}
      {body && <div className={result?.ok && result.rows.length > 0 ? "text-white [&_h2]:drop-shadow-md [&_h2+p]:drop-shadow-md [&_nav_a]:border-white/50 [&_nav_a]:bg-white/15 [&_nav_a]:backdrop-blur" : "rounded-3xl p-4 glass"}>{body}</div>}
    </main>
  );
}
