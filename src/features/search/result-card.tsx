import Link from "next/link";
import { InitialsAvatar } from "@/components/initials-avatar";
import { t, type Lang } from "@/lib/i18n";
import { fill } from "@/lib/i18n/fill";
import type { ResultCardModel } from "./result-view-model";

// The name is the one link; its ::after layer stretches over the whole card.
export function ResultCard({ lang, ...c }: ResultCardModel & { lang: Lang }) {
  return (
    <div className="flex min-h-11 items-start gap-3 rounded-xl border border-border bg-card p-4 has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
      <InitialsAvatar name={c.displayName} colour={c.dotColour} />
      <div className="min-w-0 flex-1">
        <h3 className="break-words font-heading text-base font-semibold">
          <Link href={c.href} prefetch={false} className="outline-none after:absolute after:inset-0">
            {c.displayName}
          </Link>
        </h3>
        <p className="break-words text-sm text-muted-foreground">
          @{c.handle} · {t(c.typeKey, lang)}
        </p>
        {c.meta && <p className="break-words text-sm text-muted-foreground">{c.meta}</p>}
        {c.tags.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-1 text-xs">
            {c.tags.map((tag, i) => (
              <span key={i} className="break-words rounded-pill bg-muted px-2 py-0.5">{tag}</span>
            ))}
            {c.moreTags > 0 && <span className="px-1 py-0.5">+{c.moreTags}</span>}
          </p>
        )}
        {c.searchTrust > 0 && (
          <p className="text-sm text-muted-foreground">
            {c.searchTrust === 1 ? t("search.card.trust.one", lang) : fill(t("search.card.trust.many", lang), c.searchTrust)}
          </p>
        )}
        {c.bio && <p className="mt-2 break-words text-sm">{c.bio}</p>}
      </div>
    </div>
  );
}
