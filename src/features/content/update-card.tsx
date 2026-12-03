import { t, type Lang } from "@/lib/i18n";
import type { UpdateCardModel } from "./view-models";

// Pure display. Time left and "Expired" only exist in the model for the owner.
export function UpdateCard({ model, lang }: { model: UpdateCardModel; lang: Lang }) {
  const left = model.left;
  const note =
    left.kind === "expired"
      ? t("update.expired", lang)
      : left.kind === "left"
        ? left.days > 0
          ? t("update.expiresInDays", lang).replace("{n}", String(left.days))
          : t("update.expiresInHours", lang).replace("{n}", String(left.hours))
        : null;
  return (
    <article className="flex flex-col gap-2 rounded-xl border border-border bg-surface p-4">
      <p className="flex items-start gap-2 break-words">
        {model.emoji ? <span aria-hidden="true">{model.emoji}</span> : null}
        <span className="min-w-0">{model.text}</span>
      </p>
      {model.url ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed private URL must not go through the optimiser
        <img src={model.url} alt="" loading="lazy" decoding="async" className="max-h-80 w-full rounded-lg object-cover" />
      ) : null}
      {model.place || note ? (
        <p className="text-sm text-text-secondary">{[model.place, note].filter(Boolean).join(" · ")}</p>
      ) : null}
    </article>
  );
}
