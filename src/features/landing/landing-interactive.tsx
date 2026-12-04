"use client";
/* eslint-disable @next/next/no-img-element */

import type React from "react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { fillCopy, type Copy } from "./landing-copy";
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
type FaceKey = "public" | "friends" | "family" | "cabal";
type Face = { key: FaceKey; status: boolean; playing: boolean; story: boolean };
const FACES: Face[] = [
  { key: "public", status: false, playing: false, story: false },
  { key: "friends", status: true, playing: true, story: true },
  { key: "family", status: true, playing: false, story: true },
  { key: "cabal", status: true, playing: true, story: true },
];
const NOW_PLAYING = "Suzanna · Sauti Sol";
export const FacesSection: React.FC<{ person: { name: string; avatarUrl: string }; c: Copy }> = ({ person, c }) => {
  const [i, setI] = useState(0);
  const face = FACES[i];
  const label = (k: FaceKey) => c[`faces.${k}`];
  const hidden = fillCopy(c["faces.hidden"], { face: label(face.key).toLowerCase() });
  return (
    <section className="ps-section" aria-labelledby="ps-faces">
      <div className="ps-inner ps-split">
        <div>
          <SectionHead
            id="ps-faces"
            eyebrow={c["faces.eyebrow"]}
            title={<>{c["faces.title1"]}<br />{c["faces.title2"]}</>}
            lead={c["faces.lead"]}
          />
          <div className="ps-tabs" role="tablist" aria-label={c["faces.viewAs"]}>
            {FACES.map((f, idx) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                className="ps-tab"
                aria-selected={idx === i}
                aria-controls="ps-face-panel"
                onClick={() => setI(idx)}
              >
                {label(f.key)}
              </button>
            ))}
          </div>
        </div>
        <div className="ps-glass ps-profile" id="ps-face-panel" role="tabpanel" aria-live="polite">
          <div className="ps-profile-top">
            <img loading="lazy" src={person.avatarUrl} alt="" />
            <div>
              <h3>{person.name}</h3>
              <p>{c["faces.role"]}</p>
            </div>
            <span className="ps-viewing">{fillCopy(c["faces.viewing"], { face: label(face.key) })}</span>
          </div>
          <div className="ps-face" key={face.key}>
            {face.status ? (
              <div className="ps-row">
                <span className="ps-row-icon"><IcStatus /></span>
                <div><small>{c["faces.status"]}</small>{c[`faces.status.${face.key}` as "faces.status.friends"]}</div>
              </div>
            ) : (
              <div className="ps-row ps-locked"><span className="ps-row-icon"><IcLock /></span><div><small>{c["faces.status"]}</small>{hidden}</div></div>
            )}
            {face.playing ? (
              <div className="ps-row">
                <span className="ps-row-icon"><IcMusic /></span>
                <div><small>{c["faces.listening"]}</small>{NOW_PLAYING}</div>
              </div>
            ) : (
              <div className="ps-row ps-locked"><span className="ps-row-icon"><IcLock /></span><div><small>{c["faces.listening"]}</small>{hidden}</div></div>
            )}
            {face.story ? (
              <div className="ps-row">
                <span className="ps-row-icon"><IcStory /></span>
                <div><small>{c["faces.story"]}</small>{c[`faces.story.${face.key}` as "faces.story.friends"]}</div>
                <span className="ps-tag">{face.key === "cabal" ? c["faces.circle.cabal"] : label(face.key)}</span>
              </div>
            ) : (
              <div className="ps-row ps-locked"><span className="ps-row-icon"><IcLock /></span><div><small>{c["faces.stories"]}</small>{hidden}</div></div>
            )}
            <div className="ps-row">
              <span className="ps-row-icon"><IcPen /></span>
              <div><small>{c["faces.writing"]}</small>{c["faces.post"]}</div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
/* ---------- 2. Search by what people do ---------- */
// Names and places stay as they are; roles and tags come from the translation files.
type Person = { id: "r1a" | "r1b" | "r1c" | "r2a" | "r2b" | "r2c" | "r3a" | "r3b" | "r3c" | "r4a" | "r4b" | "r4c"; name: string; place: string; vouches: number };
const SEARCHES: { q: "find.q1" | "find.q2" | "find.q3" | "find.q4"; results: Person[] }[] = [
  { q: "find.q1", results: [
    { id: "r1a", name: "Amani Wanjiru", place: "Nairobi", vouches: 42 },
    { id: "r1b", name: "Kofi Mensah", place: "Nairobi", vouches: 31 },
    { id: "r1c", name: "Zawadi Otieno", place: "Nairobi", vouches: 27 },
  ] },
  { q: "find.q2", results: [
    { id: "r2a", name: "Leila Hassan", place: "Mombasa", vouches: 58 },
    { id: "r2b", name: "Tunde Bakare", place: "Lagos", vouches: 64 },
    { id: "r2c", name: "Njeri Kamau", place: "Nairobi", vouches: 39 },
  ] },
  { q: "find.q3", results: [
    { id: "r3a", name: "Njeri Kamau", place: "Nairobi", vouches: 23 },
    { id: "r3b", name: "Ama Owusu", place: "Accra", vouches: 19 },
    { id: "r3c", name: "Musa Abdi", place: "Kisumu", vouches: 15 },
  ] },
  { q: "find.q4", results: [
    { id: "r4a", name: "Tunde Bakare", place: "Lagos", vouches: 47 },
    { id: "r4b", name: "Ama Owusu", place: "Lagos", vouches: 33 },
    { id: "r4c", name: "Kofi Mensah", place: "Lagos", vouches: 21 },
  ] },
];
export const SearchSection: React.FC<{ faces: string[]; c: Copy }> = ({ faces, c }) => {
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
        <SectionHead center id="ps-search" eyebrow={c["find.eyebrow"]} title={c["find.title"]} lead={c["find.lead"]} />
        <div className="ps-searchbox" aria-hidden="true">
          <IcSearch />
          <span>{c[s.q]}<span className="ps-caret" /></span>
        </div>
        <div className="ps-chips" role="group" aria-label={c["find.examples"]}>
          {SEARCHES.map((x, idx) => (
            <button
              key={x.q}
              type="button"
              className="ps-chip"
              aria-pressed={idx === qi}
              onClick={() => { setQi(idx); setPaused(true); }}
            >
              {c[x.q]}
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
                  <p>{c[`find.${r.id}.role`]}</p>
                </div>
              </div>
              <div className="ps-result-meta">
                <span className="ps-pill"><IcPin />{r.place}</span>
                <span className="ps-pill"><IcShield />{fillCopy(c["find.vouches"], { n: r.vouches })}</span>
                <span className="ps-pill">{c[`find.${r.id}.tag`]}</span>
              </div>
            </article>
          ))}
        </div>
        <p className="ps-note">{c["find.note"]}</p>
      </div>
    </section>
  );
};
