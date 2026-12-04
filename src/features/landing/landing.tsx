import Link from "next/link";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { Scene } from "@/components/scene";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import "./landing.css";

// The landing page as designed. Positions live in landing.css, because the CSP blocks style attributes.

const FEATURES: { id: "music" | "photos" | "blog" | "connections" | "vouches"; paths: ReactNode }[] = [
  { id: "music", paths: <><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></> },
  { id: "photos", paths: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" /></> },
  { id: "blog", paths: <><path d="M16.8 3.2a2.4 2.4 0 0 1 3.4 3.4L8 18.8 3 20l1.2-5Z" /><path d="M13 21h8" /></> },
  { id: "connections", paths: <><circle cx="12" cy="8" r="3.5" /><path d="M6 20v-1a6 6 0 0 1 12 0v1" /><path d="M5.5 6.5a2.5 2.5 0 0 0 0 5M18.5 6.5a2.5 2.5 0 0 1 0 5M2 18v-.5A4 4 0 0 1 5 13.6M22 18v-.5a4 4 0 0 0-3-3.9" /></> },
  { id: "vouches", paths: <><path d="M20 13c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V5.5l8-3 8 3Z" /><path d="m12 7.5 1.3 2.7 3 .4-2.2 2.1.6 3-2.7-1.5-2.7 1.5.6-3-2.2-2.1 3-.4Z" /></> },
];

const NAV: { key: StringKey; href: string }[] = [
  { key: "nav.home", href: "/" },
  { key: "nav.discover", href: "/search" },
  { key: "nav.people", href: "/search?type=person" },
  { key: "nav.pages", href: "/search?type=business" },
];

export function Landing({ lang, search }: { lang: Lang; search: ReactNode }) {
  // The design breaks the headline after two words, which also reads well in Swahili.
  const words = t("landing.tagline", lang).split(" ");
  return (
    <main data-bare className="pvl">
      <div className="pvl-bg">
        <Scene />
      </div>
      <div className="pvl-stage">
        <header className="pvl-header">
          <Link prefetch={false} href="/" className="pvl-logo">
            <Logo variant="secondary" onImage className="w-full" />
          </Link>
          <nav aria-label={t("shell.nav", lang)} className="pvl-nav">
            {NAV.map((item) => (
              <Link prefetch={false} key={item.key} href={item.href} aria-current={item.href === "/" ? "page" : undefined}>
                {t(item.key, lang)}
              </Link>
            ))}
          </nav>
          {search}
          <Link prefetch={false} href="/sign-in" className="pvl-pill pvl-outline pvl-signin">{t("landing.signIn", lang)}</Link>
          <Link prefetch={false} href="/sign-in" className="pvl-pill pvl-light pvl-create">{t("landing.createAccount", lang)}</Link>
        </header>

        <h1 className="pvl-title">
          {words.slice(0, 2).join(" ")} <br />
          {words.slice(2).join(" ")}
        </h1>
        <p className="pvl-lead">{t("landing.lead", lang)}</p>
        <div className="pvl-actions">
          <Link prefetch={false} href="/sign-in" className="pvl-pill pvl-primary">
            {t("landing.createSpace", lang)}
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12h16M13 5l7 7-7 7" />
            </svg>
          </Link>
          <Link prefetch={false} href="/search" className="pvl-pill pvl-light">{t("landing.explore", lang)}</Link>
        </div>
        <ul className="pvl-features">
          {FEATURES.map((f) => (
            <li key={f.id}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                {f.paths}
              </svg>
              <b>{t(`landing.${f.id}`, lang)}</b>
              <span>{t(`landing.${f.id}Sub`, lang)}</span>
            </li>
          ))}
        </ul>

        <section className="pvl-people" aria-labelledby="pvl-people">
          <div className="pvl-people-text">
            <h2 id="pvl-people">{t("landing.people", lang)}</h2>
            <p>{t("landing.peopleText", lang)}</p>
          </div>
          <div className="pvl-faces">
            {[1, 2, 3, 4, 5].map((n) => (
              // Sample portraits shipped with the app, not real members.
              // eslint-disable-next-line @next/next/no-img-element
              <img key={n} src={`/brand/landing/person-${n}.webp`} alt={`${t("landing.sampleAlt", lang)} ${n}`} width={125} height={117} />
            ))}
            <Link prefetch={false} href="/search" className="pvl-more">
              <b>{t("landing.more", lang)}</b>
              <span>{t("landing.moreSub", lang)}</span>
            </Link>
          </div>
          <small>{t("landing.sample", lang)}</small>
        </section>

        <div className="pvl-language">
          <LanguageSwitcher lang={lang} />
        </div>
      </div>
    </main>
  );
}
