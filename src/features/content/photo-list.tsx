import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import type { AudienceCircle } from "./audience-fields";
import { PhotoControls } from "./photo-controls";
import type { MyPhoto, PhotoAudience } from "./queries";

type Props = {
  lang: Lang;
  photos: MyPhoto[];
  audiences: Map<string, PhotoAudience>;
  urls: Map<string, string | null>;
  circles: AudienceCircle[];
  page: number;
  hasNext: boolean;
};

const link = "inline-flex min-h-11 items-center text-brand-blue underline";

export function PhotoList({ lang, photos, audiences, urls, circles, page, hasNext }: Props) {
  if (photos.length === 0) return <p className="text-text-secondary">{t("gallery.empty", lang)}</p>;
  return (
    <>
      <ul className="flex flex-col gap-4">
        {photos.map((p) => {
          const got = audiences.get(p.id);
          // A photo is never group audience; anything unexpected falls back to the default.
          const a = got && got.audience !== "group" ? { audience: got.audience, circleIds: got.circleIds } : { audience: "connections" as const, circleIds: [] };
          const url = p.imagePath ? urls.get(p.imagePath) : null;
          return (
            <li key={p.id} className="flex flex-col gap-2 rounded-xl border bg-surface p-3">
              {url ? (
                // Short lived signed URL: next/image optimisation would cache it.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt={p.caption ?? t("photo.alt", lang)} loading="lazy" className="max-h-80 w-full rounded-lg object-cover" />
              ) : (
                <p className="text-sm text-text-secondary">{t("photo.unavailable", lang)}</p>
              )}
              {p.caption && <p className="break-words">{p.caption}</p>}
              <p className="text-sm text-text-secondary">{t(`audience.${a.audience}`, lang)}</p>
              <details>
                <summary className="flex min-h-11 cursor-pointer items-center font-medium">{t("gallery.edit", lang)}</summary>
                <PhotoControls lang={lang} id={p.id} caption={p.caption ?? ""} circles={circles} initial={a} />
              </details>
            </li>
          );
        })}
      </ul>
      {(page > 1 || hasNext) && (
        <nav className="flex justify-between">
          {page > 1 ? (
            <Link prefetch={false} href={`/gallery?page=${page - 1}`} className={link}>
              {t("search.prev", lang)}
            </Link>
          ) : (
            <span />
          )}
          {hasNext && (
            <Link prefetch={false} href={`/gallery?page=${page + 1}`} className={link}>
              {t("search.next", lang)}
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
