import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import type { WrittenRowModel } from "./view-models";

// Display only for now; task 8.2 adds the Top 8 controls. Models carry no audience or circle, only `narrowed`.
export function WrittenList({ rows, lang }: { rows: WrittenRowModel[]; lang: Lang }) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center gap-2">
            {r.href ? (
              <Link href={r.href} className="font-medium text-brand-blue underline">
                {r.name}
              </Link>
            ) : (
              <span className="font-medium">{t("viewAs.card.unknownName", lang)}</span>
            )}
            {r.position !== null && (
              <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-sm">
                {t("vouch.written.featured", lang)} · {t("vouch.written.position", lang)} {r.position}
              </span>
            )}
          </div>
          <p className="whitespace-pre-wrap break-words">{r.body}</p>
          {r.position !== null && r.narrowed && (
            <p className="text-sm text-text-secondary">{t("vouch.written.narrowNote", lang)}</p>
          )}
          <div className="flex items-center justify-between gap-2 text-sm text-text-secondary">
            <time dateTime={r.createdAt}>{r.createdAt.slice(0, 10)}</time>
            <Link href={`/vouches/${r.id}/edit`} className="inline-flex min-h-11 items-center px-2 text-brand-blue underline">
              {t("vouch.action.edit", lang)}
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
