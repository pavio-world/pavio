import { useId } from "react";
import { cn } from "@/lib/utils";

// Pavio's own background: the Nairobi skyline with the arch, as drawn in the landing page design.
// Use it only where Pavio chose the picture. A cover a person or page chose never gets the arch.

// The picture and the arch share one coordinate system (image object-cover matches "slice"), so they stay aligned.
// The arch follows the logo: the left leg runs to the bottom, the right leg stops midway.
const SHAPES = {
  wide: { w: 1672, h: 941, mid: 1274, from: 420, to: 605, d: "M1003 941 V381 A271 271 0 0 1 1545 381 V610 H1444 V372 A170 170 0 0 0 1104 372 V941" },
  tall: { w: 941, h: 1672, mid: 670, from: 730, to: 895, d: "M500 1672 V690 A170 170 0 0 1 840 690 V900 H780 V690 A110 110 0 0 0 560 690 V1672" },
} as const;

function Arch({ shape, className }: { shape: keyof typeof SHAPES; className?: string }) {
  const { w, h, mid, from, to, d } = SHAPES[shape];
  const id = useId();
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" className={cn("absolute inset-0 size-full", className)}>
      <defs>
        <linearGradient id={`${id}glass`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d9c4ff" stopOpacity="0.55" />
          <stop offset="0.3" stopColor="#ffb0ea" stopOpacity="0.48" />
          <stop offset="0.62" stopColor="#ffc58a" stopOpacity="0.38" />
          <stop offset="1" stopColor="#ff9fb4" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={`${id}fade`} gradientUnits="userSpaceOnUse" x1="0" y1={from} x2="0" y2={to}>
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#000" />
        </linearGradient>
        <mask id={`${id}mask`} maskUnits="userSpaceOnUse" x="0" y="0" width={w} height={h}>
          <rect width={mid} height={h} fill="#fff" />
          <rect x={mid} width={w - mid} height={h} fill={`url(#${id}fade)`} />
        </mask>
      </defs>
      <path d={d} mask={`url(#${id}mask)`} fill={`url(#${id}glass)`} stroke="#fff" strokeOpacity="0.75" strokeWidth="2.5" />
    </svg>
  );
}

// `tall` is for upright boxes such as cards. Otherwise the picture follows the screen width.
export function Scene({ className, tall = false }: { className?: string; tall?: boolean }) {
  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden bg-[#0b0b2a]", className)}>
      <picture>
        {!tall && <source media="(min-width: 900px)" srcSet="/brand/landing/background-wide.webp" />}
        <img src="/brand/landing/background-tall.webp" alt="" className="size-full object-cover" />
      </picture>
      {tall ? (
        <Arch shape="tall" />
      ) : (
        <>
          <Arch shape="tall" className="min-[900px]:hidden" />
          <Arch shape="wide" className="hidden min-[900px]:block" />
        </>
      )}
    </div>
  );
}

// The page background. It fills the screen and stays put, except on profile pages, where it sits
// at the top and eases into the canvas so the cards take over (see .backdrop in globals.css).
export function Backdrop() {
  return (
    <div aria-hidden="true" className="backdrop">
      <Scene />
      <div className="backdrop-fade" />
    </div>
  );
}
