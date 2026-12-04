"use client";
/* eslint-disable @next/next/no-img-element */

import type React from "react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SectionHead } from "./landing-head";
import { IcStatus, IcMusic, IcStory, IcPen, IcShield, IcLock, IcSearch, IcPin } from "./landing-icons";

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribe = (change: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", change);
  return () => mq.removeEventListener("change", change);
};
const usePrefersReducedMotion = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia(REDUCED).matches, () => false);

/* ---------- 1. One page, many faces ---------- */

type Face = {
  label: string;
  status?: string;
  playing?: string;
  story?: { text: string; circle: string };
};

const FACES: Face[] = [
  { label: "Public" },
  {
    label: "Friends",
    status: "Heads down, shipping something new",
    playing: "Suzanna · Sauti Sol",
    story: { text: "Demo night tonight, pull up", circle: "Friends" },
  },
  {
    label: "Family",
    status: "Home for the holidays",
    story: { text: "Sunday lunch at shags", circle: "Family" },
  },
  {
    label: "The cabal",
    status: "Out of office until Monday",
    playing: "Suzanna · Sauti Sol",
    story: { text: "Who is in for Saturday?", circle: "the cabal" },
  },
];

export const FacesSection: React.FC<{ person: { name: string; avatarUrl: string } }> = ({ person }) => {
  const [i, setI] = useState(0);
  const face = FACES[i];
  return (
    <section className="ps-section" aria-labelledby="ps-faces">
      <div className="ps-inner ps-split">
        <div>
          <SectionHead
            id="ps-faces"
            eyebrow="One page, many faces"
            title={<>Show each circle<br />the right you.</>}
            lead="Your page is public, but not everything on it is for everyone. Put people into circles and decide what each circle sees. Your writing stays public; your status, stories and photos go to the circles you choose."
          />
          <div className="ps-tabs" role="tablist" aria-label="View the page as">
            {FACES.map((f, idx) => (
              <button
                key={f.label}
                type="button"
                role="tab"
                className="ps-tab"
                aria-selected={idx === i}
                aria-controls="ps-face-panel"
                onClick={() => setI(idx)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="ps-glass ps-profile" id="ps-face-panel" role="tabpanel" aria-live="polite">
          <div className="ps-profile-top">
            <img loading="lazy" src={person.avatarUrl} alt="" />
            <div>
              <h3>{person.name}</h3>
              <p>Founder, Software Engineer · Nairobi</p>
            </div>
            <span className="ps-viewing">Viewing as {face.label}</span>
          </div>
          <div className="ps-face" key={face.label}>
            {face.status ? (
              <div className="ps-row">
                <span className="ps-row-icon"><IcStatus /></span>
                <div><small>Status</small>{face.status}</div>
              </div>
            ) : (
              <div className="ps-row ps-locked"><span className="ps-row-icon"><IcLock /></span><div><small>Status</small>Hidden from {face.label.toLowerCase()}</div></div>
            )}
            {face.playing ? (
              <div className="ps-row">
                <span className="ps-row-icon"><IcMusic /></span>
                <div><small>Listening now</small>{face.playing}</div>
              </div>
            ) : (
              <div className="ps-row ps-locked"><span className="ps-row-icon"><IcLock /></span><div><small>Listening now</small>Hidden from {face.label.toLowerCase()}</div></div>
            )}
            {face.story ? (
              <div className="ps-row">
                <span className="ps-row-icon"><IcStory /></span>
                <div><small>Story · 24h</small>{face.story.text}</div>
                <span className="ps-tag">{face.story.circle}</span>
              </div>
            ) : (
              <div className="ps-row ps-locked"><span className="ps-row-icon"><IcLock /></span><div><small>Stories</small>Hidden from {face.label.toLowerCase()}</div></div>
            )}
            <div className="ps-row">
              <span className="ps-row-icon"><IcPen /></span>
              <div><small>Writing · always public</small>Why I stopped building for feeds</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ---------- 2. Search by what people do ---------- */

type SearchResult = { name: string; role: string; place: string; vouches: number; tag: string };
const SEARCHES: { q: string; results: SearchResult[] }[] = [
  {
    q: "founders in Nairobi",
    results: [
      { name: "Amani Wanjiru", role: "Founder, Shamba Pay", place: "Nairobi", vouches: 42, tag: "Fintech" },
      { name: "Kofi Mensah", role: "Co-founder, Duka Labs", place: "Nairobi", vouches: 31, tag: "Retail" },
      { name: "Zawadi Otieno", role: "Founder, Lakeside Health", place: "Nairobi", vouches: 27, tag: "Health" },
    ],
  },
  {
    q: "angel investors",
    results: [
      { name: "Leila Hassan", role: "Angel investor", place: "Mombasa", vouches: 58, tag: "Pre-seed" },
      { name: "Tunde Bakare", role: "Partner, Ember Ventures", place: "Lagos", vouches: 64, tag: "Seed" },
      { name: "Njeri Kamau", role: "Angel and operator", place: "Nairobi", vouches: 39, tag: "Climate" },
    ],
  },
  {
    q: "nutritionists",
    results: [
      { name: "Njeri Kamau", role: "Clinical nutritionist", place: "Nairobi", vouches: 23, tag: "Sports" },
      { name: "Ama Owusu", role: "Nutrition coach", place: "Accra", vouches: 19, tag: "Plant based" },
      { name: "Musa Abdi", role: "Dietitian", place: "Kisumu", vouches: 15, tag: "Family" },
    ],
  },
  {
    q: "photographers in Lagos",
    results: [
      { name: "Tunde Bakare", role: "Portrait photographer", place: "Lagos", vouches: 47, tag: "Portraits" },
      { name: "Ama Owusu", role: "Event photographer", place: "Lagos", vouches: 33, tag: "Weddings" },
      { name: "Kofi Mensah", role: "Street photographer", place: "Lagos", vouches: 21, tag: "Film" },
    ],
  },
];

export const SearchSection: React.FC<{ faces: string[] }> = ({ faces }) => {
  const reduced = usePrefersReducedMotion();
  const [qi, setQi] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (reduced || paused) return;
    const t = window.setInterval(() => setQi((n) => (n + 1) % SEARCHES.length), 3800);
    return () => window.clearInterval(t);
  }, [reduced, paused]);
  const s = SEARCHES[qi];
  return (
    <section className="ps-section" aria-labelledby="ps-search">
      <div className="ps-inner">
        <SectionHead
          center
          id="ps-search"
          eyebrow="Search that finds people"
          title="Find people by what they do."
          lead="Looking for a founder, an investor, a nutritionist or a photographer? Search by what people do and where they are, then connect straight from their page."
        />
        <div className="ps-searchbox" aria-hidden="true">
          <IcSearch />
          <span>{s.q}<span className="ps-caret" /></span>
        </div>
        <div className="ps-chips" role="group" aria-label="Example searches">
          {SEARCHES.map((x, idx) => (
            <button
              key={x.q}
              type="button"
              className="ps-chip"
              aria-pressed={idx === qi}
              onClick={() => { setQi(idx); setPaused(true); }}
            >
              {x.q}
            </button>
          ))}
        </div>
        <div className="ps-results" key={s.q} aria-live="polite">
          {s.results.map((r, idx) => (
            <article className="ps-glass ps-result" key={r.name + idx}>
              <div className="ps-result-top">
                <img loading="lazy" src={faces[(idx + qi) % faces.length]} alt="" />
                <div>
                  <h3>{r.name}</h3>
                  <p>{r.role}</p>
                </div>
              </div>
              <div className="ps-result-meta">
                <span className="ps-pill"><IcPin />{r.place}</span>
                <span className="ps-pill"><IcShield />{r.vouches} vouches</span>
                <span className="ps-pill">{r.tag}</span>
              </div>
            </article>
          ))}
        </div>
        <p className="ps-note">Example profiles</p>
      </div>
    </section>
  );
};

