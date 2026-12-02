import Link from "next/link";
import { OwnerPrompt } from "@/features/vouches/owner-prompt";
import type { SectionGroups } from "@/features/view-as/types";
import { SectionList } from "@/features/view-as/section-list";
import { t, type Lang } from "@/lib/i18n";
import { AboutPanel } from "./about-panel";
import type { CardProfile } from "./card-profiles";
import { ProfileTabs } from "./profile-tabs";
import type { TabKey } from "./tabs";

export const GALLERY_CAP = 6;
export const GALLERY_CAP_ALL = 60;

type Props = {
  tab: TabKey;
  all: boolean;
  tabHref: (tab: TabKey, all?: boolean) => string;
  groups: SectionGroups;
  profiles: ReadonlyMap<string, CardProfile>;
  media: ReadonlyMap<string, string | null>;
  now: string;
  lang: Lang;
  pageType: "person" | "business";
  about: { bio: string | null; whatIDo: string[] };
  owner: { pageType: "person" | "business" } | null; // null in the preview and for every other viewer
};

const linkClass =
  "inline-flex min-h-11 items-center text-brand-blue dark:text-link-on-dark underline underline-offset-4";

// The one place that decides which sections show on which tab (page and View as preview).
export function ProfileSections({ tab, all, tabHref, groups, profiles, media, now, lang, pageType, about, owner }: Props) {
  const common = { profiles, lang, media, now } as const;
  const neutral = <p className="mt-4 text-sm text-muted-foreground">{t("profile.tab.empty", lang)}</p>;
  const prompt = (href: string, key: "profile.tab.addPhoto" | "profile.tab.writeFirst") => (
    <p className="mt-4">
      <Link href={href} prefetch={false} className={linkClass}>{t(key, lang)}</Link>
    </p>
  );

  let panel;
  if (tab === "about") {
    panel = <AboutPanel bio={about.bio} whatIDo={about.whatIDo} lang={lang} />;
  } else if (tab === "gallery") {
    const rows = groups.gallery;
    if (rows.length === 0) {
      panel = owner ? prompt("/gallery", "profile.tab.addPhoto") : neutral;
    } else {
      const cap = all ? GALLERY_CAP_ALL : GALLERY_CAP;
      panel = (
        <>
          <SectionList {...common} groups={{ ...groups, gallery: rows.slice(0, cap) }} sections={["gallery"]} showEmpty={false} />
          {!all && rows.length > GALLERY_CAP && (
            <Link href={tabHref("gallery", true)} prefetch={false} className={linkClass}>
              {t("profile.tab.seeAll", lang)}
            </Link>
          )}
        </>
      );
    }
  } else if (tab === "vouches") {
    const empty = groups.top8.length + groups.received.length === 0;
    panel =
      empty && !owner ? (
        neutral
      ) : (
        <SectionList
          {...common}
          groups={groups}
          sections={["top8", "received"]}
          showEmpty={false}
          headings={{
            top8: pageType === "business" ? "vouch.section.top8Business" : "vouch.section.top8",
            received: "vouch.section.received",
          }}
          top8Prompt={owner ? <OwnerPrompt pageType={owner.pageType} lang={lang} /> : undefined}
        />
      );
  } else {
    panel =
      groups.writing.length === 0 ? (
        owner ? prompt("/write", "profile.tab.writeFirst") : neutral
      ) : (
        <SectionList {...common} groups={groups} sections={["writing"]} showEmpty={false} />
      );
  }

  return (
    <>
      <SectionList {...common} groups={groups} sections={["status"]} showEmpty={false} />
      <ProfileTabs tab={tab} tabHref={tabHref} lang={lang} />
      {panel}
      <SectionList {...common} groups={groups} sections={["content"]} showEmpty={false} />
    </>
  );
}
