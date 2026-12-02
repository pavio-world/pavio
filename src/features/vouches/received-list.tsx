import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import type { ReceivedRowModel } from "./view-models";

// Display only: no edit, delete or feature control. Models carry no audience or circle.
export function ReceivedList({ rows, lang }: { rows: ReceivedRowModel[]; lang: Lang }) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => {
        const name = r.name ?? t("viewAs.card.unknownName", lang);
        return (
          <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
            <div className="flex flex-wrap items-center gap-2">
              {r.href ? (
                <Link href={r.href} className="font-medium text-brand-blue underline">
                  {name}
                </Link>
              ) : (
                <span className="font-medium">{name}</span>
              )}
              {r.handle && <span className="text-sm text-text-secondary">@{r.handle}</span>}
              {r.hidden && (
                <span className="rounded-full bg-surface-subtle px-2 py-0.5 text-sm">
                  {t("vouch.received.hiddenState", lang)}
                </span>
              )}
            </div>
            <p className="whitespace-pre-wrap break-words">{r.body}</p>
            <time dateTime={r.createdAt} className="text-sm text-text-secondary">
              {r.createdAt.slice(0, 10)}
            </time>
          </li>
        );
      })}
    </ul>
  );
}
