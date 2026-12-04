import Link from "next/link";
import { InitialsAvatar } from "@/components/initials-avatar";
import { formatWhen } from "@/features/notifications/format";
import type { CardProfile } from "@/features/profiles/card-profiles";
import { t, type Lang } from "@/lib/i18n";
import { relativeStoryTime } from "./relative-time";
import { StoryCard } from "./story-card";
import { StoryDelete } from "./story-delete";
import { StoryKeys } from "./story-keys";
import type { StoryViewerItem } from "./view-model";

const CONTROL = "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-white hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white";

// One markup for every "no story" case, so no case can be told from another.
export function NotAvailable({ lang }: { lang: Lang }) {
  return (
    <main className="mx-auto flex max-w-md flex-col items-start gap-4 p-6">
      <p>{t("story.viewer.unavailable", lang)}</p>
      <Link prefetch={false} href="/home" className="inline-flex min-h-11 items-center underline">
        {t("story.viewer.home", lang)}
      </Link>
    </main>
  );
}

type Props = {
  owner: Pick<CardProfile, "handle" | "displayName" | "dotColour">;
  item: StoryViewerItem;
  imageUrl: string | null;
  now: string;
  lang: Lang;
  isOwner?: boolean;
};

export function StoryViewer({ owner, item, imageUrl, now, lang, isOwner = false }: Props) {
  const profileHref = `/${owner.handle}`;
  const hrefOf = (id: string | null) => (id ? `${profileHref}/stories?id=${id}` : profileHref);
  return (
    <main className="fixed inset-0 z-50 flex flex-col gap-3 overflow-y-auto bg-black/70 p-4 text-white backdrop-blur-md">
      <header className="flex items-center gap-3">
        <InitialsAvatar name={owner.displayName} colour={owner.dotColour} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{owner.displayName}</p>
          <time dateTime={item.row.created_at} title={formatWhen(item.row.created_at, lang)} className="text-sm">
            {relativeStoryTime(item.row.created_at, now, lang)}
          </time>
        </div>
        {/* autoFocus moves focus into the viewer on open. */}
        <Link prefetch={false} href={profileHref} autoFocus className={CONTROL} aria-label={t("story.viewer.close", lang)}>
          <span aria-hidden="true">✕</span>
        </Link>
      </header>
      <div className="flex-1 text-foreground">
        <StoryCard row={item.row} lang={lang} ownerName={owner.displayName} imageUrl={imageUrl} />
      </div>
      <StoryKeys prev={item.prevId ? hrefOf(item.prevId) : null} next={hrefOf(item.nextId)} close={profileHref} />
      {isOwner && <StoryDelete id={item.row.item_id} returnHref={profileHref} lang={lang} />}
      <nav className="flex justify-between">
        {item.prevId ? (
          <Link prefetch={false} href={hrefOf(item.prevId)} className={CONTROL} aria-label={t("story.viewer.previous", lang)}>
            <span aria-hidden="true">‹</span>
          </Link>
        ) : (
          <span />
        )}
        <Link prefetch={false} href={hrefOf(item.nextId)} className={CONTROL} aria-label={t("story.viewer.next", lang)}>
          <span aria-hidden="true">›</span>
        </Link>
      </nav>
    </main>
  );
}
