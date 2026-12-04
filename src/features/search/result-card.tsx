import Link from "next/link";
import { Icon } from "@/components/icons";
import { InitialsAvatar } from "@/components/initials-avatar";
import { t, type Lang } from "@/lib/i18n";
import { fill } from "@/lib/i18n/fill";
import type { ResultCardModel } from "./result-view-model";
import "./result-card.css";

// Two layers: the outer frame is filled by the skyline (no arch on cards), the frosted identity panel sits over its lower part.
// The name's ::after layer stretches over the whole card; controls sit above it. Design and sizes: result-card.css.
export function ResultCard({ lang, ...c }: ResultCardModel & { lang: Lang }) {
  const business = c.typeKey === "search.card.business";
  const what = c.tags.length ? c.tags.join(", ") + (c.moreTags > 0 ? ` +${c.moreTags}` : "") : c.bio;
  const trust = c.searchTrust === 1 ? t("search.card.trust.one", lang) : fill(t("search.card.trust.many", lang), c.searchTrust);
  const message = `${t("card.message", lang)} (${t("shell.comingLater", lang)})`;
  return (
    <div className="pc-wrap">
      <div className="pc-card has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-ring">
        {/* A plain img: next/image adds an inline style attribute, which the CSP blocks. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/landing/card-skyline.webp" loading="lazy" alt="" aria-hidden="true" className="pc-cover" />
        <span aria-hidden="true" className="pc-shade" />
        <span aria-hidden="true" className="pc-rim" />
        <span aria-hidden="true" className="pc-glass" />
        <div className="pc-panel">
          <div className="pc-row">
            <div className="pc-avatar">
              <InitialsAvatar src={c.photo} name={c.displayName} colour={c.dotColour} className="pc-avatar-img" />
              {c.online && (
                <span className="pc-presence">
                  <span className="sr-only">{t("card.online", lang)}</span>
                </span>
              )}
            </div>
            <div className="pc-info">
              <div className="pc-name-row">
                <h3 className="pc-name">
                  <Link href={c.href} prefetch={false} className="outline-none after:absolute after:inset-0">
                    {c.displayName}
                  </Link>
                </h3>
                {c.searchTrust > 0 && (
                  <details className="pc-vouch">
                    <summary aria-label={trust}>
                      <Icon name="vouch" />
                      {c.searchTrust}
                    </summary>
                    <p className="absolute end-0 top-full z-20 w-max max-w-48 sm:max-w-56 rounded-2xl border bg-surface px-3 py-2 text-sm font-medium text-text shadow-lg">{trust}</p>
                  </details>
                )}
              </div>
              <span className={business ? "pc-kind" : "sr-only"}>{t(c.typeKey, lang)}</span>
              {what && <p className={`pc-title line-clamp-2 break-words ${c.tags.length ? "capitalize" : ""}`}>{what}</p>}
              {c.meta && (
                <p className="pc-location break-words">
                  <Icon name="pinSolid" />
                  {c.meta}
                </p>
              )}
            </div>
            <details className="pc-more">
              <summary aria-label={t("card.menu", lang)}>
                <span />
                <span />
                <span />
              </summary>
              <div className="absolute end-0 top-full z-20 w-40 rounded-2xl border bg-surface p-1 text-text shadow-lg">
                <Link href={c.href} prefetch={false} className="flex min-h-11 items-center rounded-xl px-3 text-sm">
                  {t("card.viewPage", lang)}
                </Link>
              </div>
            </details>
          </div>
          <div className="pc-actions">
            <Link href={c.href} prefetch={false} className="pc-btn pc-btn-primary">
              <Icon name="connect" />
              {t(business ? "relationship.button.follow" : "relationship.button.connect", lang)}
            </Link>
            <button type="button" disabled title={message} aria-label={message} className="pc-btn pc-btn-glass">
              <Icon name="chat" />
              {t("card.message", lang)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
