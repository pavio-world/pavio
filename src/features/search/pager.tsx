import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import { paginate } from "./pagination";
import type { SearchRequest } from "./params";
const cls = "inline-flex min-h-11 items-center rounded-pill border border-border px-4 text-sm";
export function Pager({ request, rowCount, lang }: { request: SearchRequest; rowCount: number; lang: Lang }) {
  const { prevHref, nextHref } = paginate(request, rowCount);
  if (!prevHref && !nextHref) return null;
  return (
    <nav aria-label={t("search.pager", lang)} className="flex justify-between gap-2">
      {prevHref ? <Link href={prevHref} prefetch={false} className={cls}>{t("search.prev", lang)}</Link> : <span />}
      {nextHref && <Link href={nextHref} prefetch={false} className={cls}>{t("search.next", lang)}</Link>}
    </nav>
  );
}
