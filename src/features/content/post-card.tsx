import Link from "next/link";
import { formatCardDate } from "@/features/view-as/excerpt";
import type { Lang } from "@/lib/i18n";
import type { PostCardModel } from "./view-models";

// Pure display. Text is rendered as text; the one link is stretched over the card.
export function PostCard({ model, lang }: { model: PostCardModel; lang: Lang }) {
  return (
    <article className="relative flex flex-col overflow-hidden rounded-xl border border-border bg-surface">
      {model.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- plain lazy img keeps client JS and the optimiser out
        <img src={model.coverUrl} alt="" loading="lazy" decoding="async" className="aspect-[16/9] w-full object-cover" />
      ) : null}
      <div className="min-w-0 p-4">
        <h3 className="font-heading text-lg font-semibold">
          <Link
            href={model.href}
            prefetch={false}
            className="inline-flex min-h-11 items-center break-words after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-brand-blue"
          >
            {model.title}
          </Link>
        </h3>
        <p className="text-sm text-text-secondary">{formatCardDate(model.date, lang)}</p>
        {model.excerpt ? <p className="mt-2 whitespace-pre-line break-words">{model.excerpt}</p> : null}
      </div>
    </article>
  );
}
