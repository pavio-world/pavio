import type { ReactNode } from "react";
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
  const empty_ = (key: TabKey) => (
    <>
      <h2>{t(`profile.tab.${key}`, lang)}</h2>
      <p className="mt-2 text-sm text-muted-foreground">{t("profile.tab.empty", lang)}</p>
    </>
  );
  const prompt = (href: string, key: "profile.tab.addPhoto" | "profile.tab.writeFirst") => (
    <p className="mt-4">
      <Link href={href} prefetch={false} className={linkClass}>{t(key, lang)}</Link>
    </p>
  );

  const about_ = <AboutPanel bio={about.bio} whatIDo={about.whatIDo} lang={lang} business={pageType === "business"} />;

  const rows = groups.gallery;
  const showAll = all && tab === "gallery";
  const gallery =
    rows.length === 0 ? (
      owner ? prompt("/gallery", "profile.tab.addPhoto") : empty_("gallery")
    ) : (
      <>
        <SectionList {...common} groups={{ ...groups, gallery: rows.slice(0, showAll ? GALLERY_CAP_ALL : GALLERY_CAP) }} sections={["gallery"]} showEmpty={false} />
        {!showAll && rows.length > GALLERY_CAP && (
          <Link href={tabHref("gallery", true)} prefetch={false} className={linkClass}>
            {t("profile.tab.seeAll", lang)}
          </Link>
        )}
      </>
    );

  const vouches =
    groups.top8.length + groups.received.length === 0 && !owner ? (
      empty_("vouches")
    ) : (
      <SectionList
        {...common}
        groups={groups}
        sections={["received", "top8"]}
        showEmpty={false}
        headings={{
          top8: pageType === "business" ? "vouch.section.top8Business" : "vouch.section.top8",
          received: "vouch.section.received",
        }}
        top8Prompt={owner ? <OwnerPrompt pageType={owner.pageType} lang={lang} /> : undefined}
      />
    );

  const blog =
    groups.writing.length === 0 ? (
      owner ? prompt("/write", "profile.tab.writeFirst") : empty_("blog")
    ) : (
      <SectionList {...common} groups={groups} sections={["writing"]} showEmpty={false} />
    );

  // On phones only the chosen tab shows. From lg up every section shows and there are no tabs.
  const panel = (key: TabKey, children: ReactNode) => (
    <div className={`min-w-0 rounded-3xl p-4 glass ${tab === key ? "block" : "hidden lg:block"}`}>{children}</div>
  );

  return (
    <>
      <SectionList {...common} groups={groups} sections={["status"]} showEmpty={false} />
      <ProfileTabs tab={tab} tabHref={tabHref} lang={lang} />
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.2fr_1fr]">
        {panel("about", about_)}
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-4">
          {panel("gallery", gallery)}
          {panel("vouches", vouches)}
        </div>
        {panel("blog", blog)}
      </div>
      <SectionList {...common} groups={groups} sections={["content"]} showEmpty={false} />
    </>
  );
}
