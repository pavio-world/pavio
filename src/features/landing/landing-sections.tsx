/* eslint-disable @next/next/no-img-element */

import type React from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { site } from "@/config/site";
import { t, type Lang } from "@/lib/i18n";
import type { Copy } from "./landing-copy";
import { SectionHead } from "./landing-head";
import { IcStatus, IcMusic, IcStory, IcPen, IcPhoto, IcShield, IcSearch, IcCheck, IcCircles, IcBuilding, IcPhone, IcArrow } from "./landing-icons";

/* ---------- 3. Everything about you, in one place ---------- */

export const EverythingSection: React.FC<{ faces: string[]; c: Copy }> = ({ faces, c }) => (
  <section className="ps-section" aria-labelledby="ps-all">
    <div className="ps-inner">
      <SectionHead
        center
        id="ps-all"
        eyebrow={c["all.eyebrow"]}
        title={c["all.title"]}
        lead={c["all.lead"]}
      />
      <div className="ps-bento">
        <article className="ps-glass ps-tile ps-span-2">
          <span className="ps-tile-icon"><IcStatus /></span>
          <h3>{c["all.status.title"]}</h3>
          <p>{c["all.status.text"]}</p>
          <div className="ps-visual"><span className="ps-status"><i />{c["all.status.example"]}</span></div>
        </article>
        <article className="ps-glass ps-tile ps-span-2">
          <span className="ps-tile-icon"><IcMusic /></span>
          <h3>{c["all.music.title"]}</h3>
          <span className="ps-soon">{c["all.soon"]}</span>
          <p>{c["all.music.text"]}</p>
          <div className="ps-visual">
            <div className="ps-player">
              <span className="ps-cover" />
              <div><b>Suzanna</b><span>Sauti Sol</span></div>
              <span className="ps-bars" aria-hidden="true"><i /><i /><i /><i /></span>
            </div>
          </div>
        </article>
        <article className="ps-glass ps-tile ps-span-2">
          <span className="ps-tile-icon"><IcStory /></span>
          <h3>{c["all.stories.title"]}</h3>
          <p>{c["all.stories.text"]}</p>
          <div className="ps-visual ps-rings">
            {(["friends", "family", "team"] as const).map((k, idx) => (
              <div className="ps-ring" key={k}><span><img loading="lazy" src={faces[idx + 1]} alt="" /></span>{c[`all.ring.${k}`]}</div>
            ))}
          </div>
        </article>
        <article className="ps-glass ps-tile ps-span-3">
          <span className="ps-tile-icon"><IcPen /></span>
          <h3>{c["all.writing.title"]}</h3>
          <p>{c["all.writing.text"]}</p>
          <div className="ps-visual ps-posts">
            <div className="ps-post"><b>{c["all.post1"]}</b><span>{c["all.read6"]}</span></div>
            <div className="ps-post"><b>{c["all.post2"]}</b><span>{c["all.read4"]}</span></div>
          </div>
        </article>
        <article className="ps-glass ps-tile ps-span-3">
          <span className="ps-tile-icon"><IcPhoto /></span>
          <h3>{c["all.photos.title"]}</h3>
          <p>{c["all.photos.text"]}</p>
          <div className="ps-visual ps-gallery" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((n) => (
              <i key={n} />
            ))}
          </div>
        </article>
      </div>
    </div>
  </section>
);

/* ---------- 4. Vouches ---------- */

export const VouchSection: React.FC<{ faces: string[]; c: Copy }> = ({ faces, c }) => (
  <section className="ps-section" aria-labelledby="ps-vouch">
    <div className="ps-inner ps-split ps-flip">
      <div>
        <SectionHead
          id="ps-vouch"
          eyebrow={c["vouch.eyebrow"]}
          title={c["vouch.title"]}
          lead={c["vouch.lead"]}
        />
        <ul className="ps-points">
          <li><IcCheck /><span><b>{c["vouch.p1.b"]}</b> {c["vouch.p1"]}</span></li>
          <li><IcCheck /><span><b>{c["vouch.p2.b"]}</b> {c["vouch.p2"]}</span></li>
          <li><IcCheck /><span><b>{c["vouch.p3.b"]}</b> {c["vouch.p3"]}</span></li>
        </ul>
      </div>
      <div className="ps-glass ps-vouch-card">
        <div className="ps-vouch-head">
          <img loading="lazy" src={faces[2]} alt="" />
          <div>
            <h3>Kofi Mensah</h3>
            <p>{c["vouch.role"]}</p>
          </div>
          <span className="ps-soon">{c["vouch.example"]}</span>
          <span className="ps-badge"><IcShield />{c["vouch.badge"]}</span>
        </div>
        <div className="ps-skills">
          <span>{c["vouch.s1"]}</span><span>{c["vouch.s2"]}</span><span>{c["vouch.s3"]}</span><span>{c["vouch.s4"]}</span>
        </div>
        <div className="ps-vouchers">
          <span className="ps-stack">
            {faces.slice(0, 4).map((f, idx) => <img loading="lazy" key={idx} src={f} alt="" />)}
          </span>
          {c["vouch.by"]}
        </div>
        <p className="ps-top8-label">{c["vouch.top8"]}</p>
        <div className="ps-top8-row">
          {[0, 1, 3, 4, 2].map((n, idx) => (
            <img loading="lazy" key={idx} src={faces[n]} alt="" className={n === 2 ? "ps-new" : undefined} />
          ))}
          <i /><i /><i />
        </div>
      </div>
    </div>
  </section>
);

/* ---------- 5. Businesses ---------- */

export const BusinessSection: React.FC<{ c: Copy }> = ({ c }) => (
  <section className="ps-section" aria-labelledby="ps-biz">
    <div className="ps-inner ps-split">
      <div>
        <SectionHead
          id="ps-biz"
          eyebrow={c["biz.eyebrow"]}
          title={<>{c["biz.title1"]}<br />{c["biz.title2"]}</>}
          lead={c["biz.lead"]}
        />
        <ul className="ps-points">
          <li><IcBuilding /><span><b>{c["biz.p1.b"]}</b> {c["biz.p1"]}</span></li>
          <li><IcCircles /><span><b>{c["biz.p2.b"]}</b> {c["biz.p2"]}</span></li>
          <li><IcCheck /><span><b>{c["biz.p3.b"]}</b> {c["biz.p3"]}</span></li>
        </ul>
      </div>
      <div className="ps-glass ps-biz">
        <div className="ps-biz-cover"  />
        <div className="ps-biz-body">
          <div className="ps-biz-logo" aria-hidden="true">K</div>
          <div className="ps-biz-title">
            <h3>Kahawa House</h3>
            <span className="ps-soon">{c["vouch.example"]}</span>
          </div>
          <p className="ps-biz-sub">{c["biz.sub"]}</p>
          <div className="ps-biz-actions" aria-hidden="true">
            <span className="ps-mini-btn blue">{c["biz.follow"]}</span>
            <span className="ps-mini-btn light">{c["biz.message"]}</span>
          </div>
          <div className="ps-biz-circles">
            <div><b>{c["biz.suppliers"]}</b><span>{c["biz.suppliers.n"]}</span></div>
            <div><b>{c["biz.partners"]}</b><span>{c["biz.partners.n"]}</span></div>
            <div><b>{c["biz.regulars"]}</b><span>{c["biz.regulars.n"]}</span></div>
          </div>
        </div>
      </div>
    </div>
  </section>
);

/* ---------- 6. No feed ---------- */

export const NoFeedSection: React.FC<{ faces: string[]; c: Copy }> = ({ faces, c }) => (
  <section className="ps-section" aria-labelledby="ps-nofeed">
    <div className="ps-inner ps-split ps-flip">
      <div>
        <SectionHead
          id="ps-nofeed"
          eyebrow={c["nofeed.eyebrow"]}
          title={<>{c["nofeed.title1"]}<br />{c["nofeed.title2"]}</>}
          lead={c["nofeed.lead"]}
        />
      </div>
      <div className="ps-notes">
        <div className="ps-glass ps-notif">
          <img loading="lazy" src={faces[1]} alt="" />
          <div><p><b>Amani Wanjiru</b> {c["nofeed.n1"]}</p><span>{c["nofeed.n1.time"]}</span></div>
          <i className="ps-dot" aria-label={c["nofeed.new"]} />
        </div>
        <div className="ps-glass ps-notif">
          <img loading="lazy" src={faces[2]} alt="" />
          <div><p><b>Kofi Mensah</b> {c["nofeed.n2"]}</p><span>{c["nofeed.n2.time"]}</span></div>
          <i className="ps-dot" aria-label={c["nofeed.new"]} />
        </div>
        <div className="ps-glass ps-notif">
          <span className="ps-notif-icon"><IcSearch /></span>
          <div><p>{c["nofeed.n3.a"]} <b>{c["nofeed.n3.b"]}</b> {c["nofeed.n3.c"]}</p><span>{c["nofeed.n3.time"]}</span></div>
        </div>
      </div>
    </div>
  </section>
);

export const ClaimSection: React.FC<{ c: Copy }> = ({ c }) => (
  <section className="ps-section" aria-labelledby="ps-claim">
    <div className="ps-inner">
      <div className="ps-glass ps-claim">
        <p className="ps-eyebrow">{c["claim.eyebrow"]}</p>
        <h2 className="ps-h2" id="ps-claim">{c["claim.title1"]}<br className="ps-br" /> {c["claim.title2"]}</h2>
        <p className="ps-lead">{c["claim.lead"]}</p>
        <Link prefetch={false} href="/sign-in?new=1" className="ps-claim-form">
          <span className="ps-claim-domain">{site.domain}/</span>
          <span className="ps-claim-name">{c["claim.name"]}</span>
          <span className="ps-btn">{c["claim.button"]}<IcArrow /></span>
        </Link>
        <p className="ps-install"><IcPhone />{c["claim.install"]}</p>
      </div>
    </div>
  </section>
);

export const Footer = ({ children, c, lang }: { children: React.ReactNode; c: Copy; lang: Lang }) => {
  const columns = [
    { title: site.name, links: [[c["foot.discover"], "/search"], [c["foot.people"], "/search?type=person"], [c["foot.pages"], "/search?type=business"], [c["foot.business"], "/sign-in?new=1"]] },
    { title: c["foot.account"], links: [[c["foot.signIn"], "/sign-in"], [c["foot.create"], "/sign-in?new=1"]] },
    { title: c["foot.legal"], links: [[c["foot.privacy"], "/privacy"], [c["foot.terms"], "/terms"]] },
  ];
  return (
    <footer className="ps-foot">
      <div className="ps-inner">
        <div className="ps-foot-grid">
          <div>
            <Link prefetch={false} className="ps-foot-brand" href="/"><Logo variant="secondary" onImage className="w-32" /></Link>
            <p className="ps-foot-tag">{t("landing.tagline", lang)} {c["foot.about"]}</p>
          </div>
          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h4>{col.title}</h4>
              <ul>{col.links.map(([label, href]) => <li key={href}><Link prefetch={false} href={href}>{label}</Link></li>)}</ul>
            </nav>
          ))}
        </div>
        <div className="ps-foot-bottom">
          <span>© 2026 {site.name}</span>
          {children}
          <span>{site.domain}</span>
        </div>
      </div>
    </footer>
  );
};
