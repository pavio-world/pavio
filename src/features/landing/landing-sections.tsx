/* eslint-disable @next/next/no-img-element */

import type React from "react";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { SectionHead } from "./landing-head";
import { IcStatus, IcMusic, IcStory, IcPen, IcPhoto, IcShield, IcSearch, IcCheck, IcCircles, IcBuilding, IcPhone, IcArrow } from "./landing-icons";

/* ---------- 3. Everything about you, in one place ---------- */

export const EverythingSection: React.FC<{ faces: string[] }> = ({ faces }) => (
  <section className="ps-section" aria-labelledby="ps-all">
    <div className="ps-inner">
      <SectionHead
        center
        id="ps-all"
        eyebrow="Your page"
        title="Everything about you, in one place."
        lead="Pavio is the page you would build if the internet gave you a room of your own. Here is what lives on it."
      />
      <div className="ps-bento">
        <article className="ps-glass ps-tile ps-span-2">
          <span className="ps-tile-icon"><IcStatus /></span>
          <h3>Status</h3>
          <p>A line that says where you are right now. It stays until you change it.</p>
          <div className="ps-visual"><span className="ps-status"><i />On leave until the 12th</span></div>
        </article>
        <article className="ps-glass ps-tile ps-span-2">
          <span className="ps-tile-icon"><IcMusic /></span>
          <h3>Now playing</h3>
          <span className="ps-soon">Coming soon</span>
          <p>Connect Last.fm and your page shows what you are listening to.</p>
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
          <h3>Stories for your circles</h3>
          <p>Moments that last 24 hours, shared only with the circles you pick.</p>
          <div className="ps-visual ps-rings">
            {["Friends", "Family", "Team"].map((c, idx) => (
              <div className="ps-ring" key={c}><span><img loading="lazy" src={faces[idx + 1]} alt="" /></span>{c}</div>
            ))}
          </div>
        </article>
        <article className="ps-glass ps-tile ps-span-3">
          <span className="ps-tile-icon"><IcPen /></span>
          <h3>Writing</h3>
          <p>A blog on your own page. Your writing is always public, so anyone can find it.</p>
          <div className="ps-visual ps-posts">
            <div className="ps-post"><b>Why I stopped building for feeds</b><span>6 min read</span></div>
            <div className="ps-post"><b>Notes from a week in the field</b><span>4 min read</span></div>
          </div>
        </article>
        <article className="ps-glass ps-tile ps-span-3">
          <span className="ps-tile-icon"><IcPhoto /></span>
          <h3>Photos and galleries</h3>
          <p>Albums for the moments worth keeping, visible to the circles you choose.</p>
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

export const VouchSection: React.FC<{ faces: string[] }> = ({ faces }) => (
  <section className="ps-section" aria-labelledby="ps-vouch">
    <div className="ps-inner ps-split ps-flip">
      <div>
        <SectionHead
          id="ps-vouch"
          eyebrow="Vouches"
          title={<>Trust you can see.</>}
          lead="Likes are cheap. A vouch says you know someone and you stand behind them."
        />
        <ul className="ps-points">
          <li><IcCheck /><span><b>Vouch for people you know.</b> It shows on their page as an endorsement.</span></li>
          <li><IcCheck /><span><b>Build your Top 8.</b> The people you vouch for can sit in your Top 8, and you can swap them any time.</span></li>
          <li><IcCheck /><span><b>Every vouch is kept.</b> Nothing is lost when someone moves out of your Top 8.</span></li>
        </ul>
      </div>
      <div className="ps-glass ps-vouch-card">
        <div className="ps-vouch-head">
          <img loading="lazy" src={faces[2]} alt="" />
          <div>
            <h3>Kofi Mensah</h3>
            <p>Co-founder, Duka Labs</p>
          </div>
          <span className="ps-soon">Example</span>
          <span className="ps-badge"><IcShield />Vouched</span>
        </div>
        <div className="ps-skills">
          <span>Product</span><span>Fundraising</span><span>Team building</span><span>Retail</span>
        </div>
        <div className="ps-vouchers">
          <span className="ps-stack">
            {faces.slice(0, 4).map((f, idx) => <img loading="lazy" key={idx} src={f} alt="" />)}
          </span>
          Vouched for by 31 people, including 3 you know
        </div>
        <p className="ps-top8-label">Your Top 8</p>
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

export const BusinessSection: React.FC = () => (
  <section className="ps-section" aria-labelledby="ps-biz">
    <div className="ps-inner ps-split">
      <div>
        <SectionHead
          id="ps-biz"
          eyebrow="Pavio for businesses"
          title={<>Your business,<br />easy to find.</>}
          lead="Remember the Yellow Pages? Pavio brings it back as pages businesses actually run: what you do and where you are."
        />
        <ul className="ps-points">
          <li><IcBuilding /><span><b>People follow businesses</b> to stay close to the places they love.</span></li>
          <li><IcCircles /><span><b>Businesses connect with businesses,</b> and group suppliers and partners into circles.</span></li>
          <li><IcCheck /><span><b>Run it from your own account.</b> One login for your page and the businesses you manage.</span></li>
        </ul>
      </div>
      <div className="ps-glass ps-biz">
        <div className="ps-biz-cover"  />
        <div className="ps-biz-body">
          <div className="ps-biz-logo" aria-hidden="true">K</div>
          <div className="ps-biz-title">
            <h3>Kahawa House</h3>
            <span className="ps-soon">Example</span>
          </div>
          <p className="ps-biz-sub">Coffee shop · Westlands, Nairobi · 2.4k followers</p>
          <div className="ps-biz-actions" aria-hidden="true">
            <span className="ps-mini-btn blue">Follow</span>
            <span className="ps-mini-btn light">Message</span>
          </div>
          <div className="ps-biz-circles">
            <div><b>Suppliers</b><span>6 businesses</span></div>
            <div><b>Partners</b><span>4 businesses</span></div>
            <div><b>Regulars</b><span>318 people</span></div>
          </div>
        </div>
      </div>
    </div>
  </section>
);

/* ---------- 6. No feed ---------- */

export const NoFeedSection: React.FC<{ faces: string[] }> = ({ faces }) => (
  <section className="ps-section" aria-labelledby="ps-nofeed">
    <div className="ps-inner ps-split ps-flip">
      <div>
        <SectionHead
          id="ps-nofeed"
          eyebrow="No feed, on purpose"
          title={<>No endless scroll.<br />Just your people.</>}
          lead="Pavio has no feed to keep you hooked. You come back because something real happened: someone found you, visited your page or vouched for you."
        />
      </div>
      <div className="ps-notes">
        <div className="ps-glass ps-notif">
          <img loading="lazy" src={faces[1]} alt="" />
          <div><p><b>Amani Wanjiru</b> viewed your page</p><span>2 minutes ago</span></div>
          <i className="ps-dot" aria-label="New" />
        </div>
        <div className="ps-glass ps-notif">
          <img loading="lazy" src={faces[2]} alt="" />
          <div><p><b>Kofi Mensah</b> vouched for you</p><span>1 hour ago</span></div>
          <i className="ps-dot" aria-label="New" />
        </div>
        <div className="ps-glass ps-notif">
          <span className="ps-notif-icon"><IcSearch /></span>
          <div><p>You showed up in <b>48 searches</b> this week</p><span>Most searched as: founder in Nairobi</span></div>
        </div>
      </div>
    </div>
  </section>
);

export const ClaimSection = () => (
  <section className="ps-section" aria-labelledby="ps-claim">
    <div className="ps-inner">
      <div className="ps-glass ps-claim">
        <p className="ps-eyebrow">Claim your place</p>
        <h2 className="ps-h2" id="ps-claim">Your place in the world<br className="ps-br" /> starts with a name.</h2>
        <p className="ps-lead">Create your account, then pick your Pavio link. It takes a minute and it is free.</p>
        <Link prefetch={false} href="/sign-in?new=1" className="ps-claim-form">
          <span className="ps-claim-domain">pavio.world/</span>
          <span className="ps-claim-name">yourname</span>
          <span className="ps-btn">Claim it<IcArrow /></span>
        </Link>
        <p className="ps-install"><IcPhone />Install Pavio on your phone straight from the browser.</p>
      </div>
    </div>
  </section>
);

const COLUMNS = [
  { title: "Pavio", links: [["Discover", "/search"], ["People", "/search?type=person"], ["Pages", "/search?type=business"], ["For businesses", "/sign-in?new=1"]] },
  { title: "Account", links: [["Sign in", "/sign-in"], ["Create account", "/sign-in?new=1"]] },
  { title: "Legal", links: [["Privacy", "/privacy"], ["Terms", "/terms"]] },
];

export const Footer = ({ children }: { children: React.ReactNode }) => (
  <footer className="ps-foot">
    <div className="ps-inner">
      <div className="ps-foot-grid">
        <div>
          <Link prefetch={false} className="ps-foot-brand" href="/"><Logo variant="secondary" onImage className="w-32" /></Link>
          <p className="ps-foot-tag">Your place in the world. A personal page for you, your work and the people you connect with.</p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h4>{col.title}</h4>
            <ul>{col.links.map(([label, href]) => <li key={label}><Link prefetch={false} href={href}>{label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <div className="ps-foot-bottom">
        <span>© 2026 Pavio</span>
        {children}
        <span>pavio.world</span>
      </div>
    </div>
  </footer>
);
