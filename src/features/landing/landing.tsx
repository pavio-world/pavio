/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { LanguageSwitcher } from "@/components/language-switcher";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import { ArchLines, ArrowIcon, MusicIcon, PenIcon, PeopleIcon, PhotoIcon, ShieldIcon } from "./landing-icons";
import { FacesSection, SearchSection } from "./landing-interactive";
import { BusinessSection, ClaimSection, EverythingSection, Footer, NoFeedSection, VouchSection } from "./landing-sections";
import { getCopy } from "./landing-copy";
import "./landing.css";

const FEATURES = [
  { key: "music", Icon: MusicIcon },
  { key: "photos", Icon: PhotoIcon },
  { key: "blog", Icon: PenIcon },
  { key: "connections", Icon: PeopleIcon },
  { key: "vouches", Icon: ShieldIcon },
] as const;

const NAV: [StringKey, string][] = [
  ["nav.home", "/"],
  ["nav.discover", "/search"],
  ["nav.people", "/search?type=person"],
  ["nav.pages", "/search?type=business"],
];

const FACES = [1, 2, 3, 4, 5].map((n) => `/brand/landing/face-${n}.jpg`);

// `search` is the page's own search form, so the landing keeps no search logic.
export function Landing({ lang, search }: { lang: Lang; search: ReactNode }) {
  const words = t("landing.tagline", lang).split(" ");
  const copy = getCopy(lang);
  return (
    <main data-bare className="pl-root">
      <section className="pl-stage">
        <img className="pl-bg" src="/brand/landing/hero.jpg" alt="" />
        <div className="pl-bg-tint" aria-hidden="true" />

        <header className="pl-nav">
          <Link prefetch={false} className="pl-brand" href="/">
            <Logo variant="secondary" onImage />
          </Link>
          <nav aria-label={t("shell.nav", lang)}>
            <ul className="pl-links">
              {NAV.map(([key, href]) => (
                <li key={key}>
                  <Link prefetch={false} href={href} aria-current={href === "/" ? "page" : undefined}>
                    {t(key, lang)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {search}
          <div className="pl-auth">
            <Link prefetch={false} className="pl-pill pl-pill-outline" href="/sign-in">{t("landing.signIn", lang)}</Link>
            <Link prefetch={false} className="pl-pill pl-pill-light" href="/sign-in?new=1">{t("landing.createAccount", lang)}</Link>
          </div>
        </header>

        <div className="pl-hero">
          <h1 className="pl-title">
            {words.slice(0, 2).join(" ")} <br />
            {words.slice(2).join(" ")}
          </h1>
          <p className="pl-lead">{t("landing.lead", lang)}</p>
          <div className="pl-ctas">
            <Link prefetch={false} className="pl-btn pl-btn-primary" href="/sign-in?new=1">
              {t("landing.createSpace", lang)}
              <ArrowIcon />
            </Link>
            <Link prefetch={false} className="pl-btn pl-btn-light" href="/search">{t("landing.explore", lang)}</Link>
          </div>
        </div>

        <ul className="pl-features">
          {FEATURES.map(({ key, Icon }) => (
            <li key={key}>
              <Icon />
              <strong>{t(`landing.${key}`, lang)}</strong>
              <span>{t(`landing.${key}Sub`, lang)}</span>
            </li>
          ))}
        </ul>

        <div className="pl-arch-wrap" aria-hidden="true">
          <div className="pl-arch" />
          <ArchLines />
        </div>

        <aside className="pl-people" aria-labelledby="pl-people-title">
          <div className="pl-people-copy">
            <h2 id="pl-people-title">{t("landing.people", lang)}</h2>
            <p>{t("landing.peopleText", lang)}</p>
          </div>
          <div className="pl-people-sep" aria-hidden="true" />
          <div className="pl-people-row">
            <ul className="pl-people-list">
              {FACES.map((src) => (
                <li key={src}>
                  <span className="pl-person">
                    <img src={src} alt={t("landing.sampleAlt", lang)} />
                  </span>
                </li>
              ))}
            </ul>
            <Link prefetch={false} className="pl-more" href="/search?type=person">
              <strong>{t("landing.more", lang)}</strong>
              <span>{t("landing.moreSub", lang)}</span>
            </Link>
          </div>
        </aside>
      </section>

      <div className="ps-wrap">
        <FacesSection person={{ name: "Dominic Mule", avatarUrl: FACES[0] }} c={copy} />
        <SearchSection faces={FACES.slice(1)} c={copy} />
        <EverythingSection faces={FACES} c={copy} />
        <VouchSection faces={FACES} c={copy} />
        <BusinessSection c={copy} />
        <NoFeedSection faces={FACES} c={copy} />
        <ClaimSection c={copy} />
        <Footer c={copy} lang={lang}>
          <span className="pvl-language" lang={lang}>
            <LanguageSwitcher lang={lang} />
          </span>
        </Footer>
      </div>
    </main>
  );
}
