import Link from "next/link";
import { InitialsAvatar } from "@/components/initials-avatar";
import { t, type Lang } from "@/lib/i18n";
import type { Top8CardModel } from "./view-models";

// Pure display. Text is plain text; the one link is stretched over the card and only exists when a handle is known.
export function Top8Card({ model, lang }: { model: Top8CardModel; lang: Lang }) {
  const name = model.name ?? t("viewAs.card.unknownName", lang);
  return (
    <article className="relative flex items-start gap-3 rounded-xl border border-border bg-surface p-4">
      <InitialsAvatar name={name} colour={model.dotColour ?? "terracotta"} />
      <div className="min-w-0 flex-1">
        {model.href ? (
          <Link
            href={model.href}
            prefetch={false}
            className="inline-flex min-h-11 items-center font-medium after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-brand-blue"
          >
            {name}
          </Link>
        ) : (
          <span className="inline-flex min-h-11 items-center font-medium">{name}</span>
        )}
        {model.excerpt ? <p className="whitespace-pre-line break-words">{model.excerpt}</p> : null}
      </div>
    </article>
  );
}
