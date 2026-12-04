import type React from "react";

export const ARCH_RIGHT_END = 440;
export const ARCH_T = 118;
export const ARCH_IN_R = 271 - ARCH_T;
export const ARCH_IN_X = 542 - ARCH_T;

const icon = (children: React.ReactNode) => (
  <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

export const SearchIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="7" />
    <path d="M16 16l5 5" />
  </svg>
);
export const ArrowIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 12h15M13 6l6 6-6 6" />
  </svg>
);
export const MusicIcon = () => icon(<><path d="M12 24V7l14-3v17" /><circle cx="8.5" cy="24" r="3.5" /><circle cx="22.5" cy="21" r="3.5" /></>);
export const PhotoIcon = () => icon(<><rect x="4" y="5" width="24" height="22" rx="3" /><circle cx="11.5" cy="12" r="2.5" /><path d="M4 23l7.5-7 5.5 5 4-3.5L28 23" /></>);
export const PenIcon = () => icon(<><path d="M20.5 6.5l5 5L12 25l-6.5 1.5L7 20z" /><path d="M17.5 9.5l5 5" /><path d="M5 28h22" /></>);
export const PeopleIcon = () => icon(<><circle cx="16" cy="10" r="3.5" /><circle cx="7.5" cy="12" r="2.8" /><circle cx="24.5" cy="12" r="2.8" /><path d="M9.5 24c0-4 2.9-7 6.5-7s6.5 3 6.5 7" /><path d="M3 23c0-3 2-5.3 4.5-5.3 1.2 0 2.3.5 3.1 1.3" /><path d="M29 23c0-3-2-5.3-4.5-5.3-1.2 0-2.3.5-3.1 1.3" /></>);
export const ShieldIcon = () => icon(<><path d="M16 3.5l10 4v7.5c0 6.5-4.3 11.2-10 13.5C10.3 26.2 6 21.5 6 15V7.5z" /><path d="M16 10.2l1.7 3.4 3.8.5-2.7 2.6.6 3.7-3.4-1.8-3.4 1.8.6-3.7-2.7-2.6 3.8-.5z" strokeWidth="1.6" /></>);

const sIcon = (children: React.ReactNode) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
export const IcStatus = () => sIcon(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const IcMusic = () => sIcon(<><path d="M9 18V5l11-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="17" cy="16" r="3" /></>);
export const IcStory = () => sIcon(<><circle cx="12" cy="12" r="9" strokeDasharray="4 3" /><circle cx="12" cy="12" r="4.5" /></>);
export const IcPen = () => sIcon(<><path d="M15.5 4.5l4 4L9 19l-5 1 1-5z" /><path d="M13 7l4 4" /></>);
export const IcPhoto = () => sIcon(<><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="8.5" cy="9.5" r="1.8" /><path d="M3 17l5.5-5 4 3.5 3-2.5L21 17" /></>);
export const IcShield = () => sIcon(<><path d="M12 3l8 3.2v6c0 5-3.4 8.6-8 10.3-4.6-1.7-8-5.3-8-10.3v-6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></>);
export const IcEye = () => sIcon(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>);
export const IcLock = () => sIcon(<><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>);
export const IcSearch = () => sIcon(<><circle cx="10.5" cy="10.5" r="7" /><path d="M16 16l5 5" /></>);
export const IcPin = () => sIcon(<><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>);
export const IcCheck = () => sIcon(<><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 9.8" /></>);
export const IcCircles = () => sIcon(<><circle cx="9" cy="12" r="6" /><circle cx="15" cy="12" r="6" /></>);
export const IcBuilding = () => sIcon(<><path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" /><path d="M16 9h2a2 2 0 0 1 2 2v10" /><path d="M8 7h4M8 11h4M8 15h4M3 21h18" /></>);
export const IcBell = () => sIcon(<><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z" /><path d="M10 20a2 2 0 0 0 4 0" /></>);
export const IcPhone = () => sIcon(<><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></>);
export const IcArrow = () => sIcon(<path d="M4 12h15M13 6l6 6-6 6" />);

export const ArchLines: React.FC = () => (
  <svg className="pl-arch-lines" viewBox="0 0 542 640" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="pl-stroke-l" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="640">
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
        <stop offset="0.45" stopColor="#ffe6f4" stopOpacity="0.65" />
        <stop offset="0.72" stopColor="#ffe6f4" stopOpacity="0.4" />
        <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="pl-stroke-r" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={ARCH_RIGHT_END}>
        <stop offset="0" stopColor="#ffffff" stopOpacity="0.85" />
        <stop offset="0.62" stopColor="#ffe6f4" stopOpacity="0.6" />
        <stop offset="0.8" stopColor="#ffd6c8" stopOpacity="0.35" />
        <stop offset="1" stopColor="#ffd6c8" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="pl-glow-l" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="640">
        <stop offset="0" stopColor="#ffd2ec" stopOpacity="0.9" />
        <stop offset="0.6" stopColor="#ffb39a" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ffb39a" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="pl-glow-r" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={ARCH_RIGHT_END}>
        <stop offset="0" stopColor="#ffd2ec" stopOpacity="0.9" />
        <stop offset="0.7" stopColor="#ffb39a" stopOpacity="0.55" />
        <stop offset="1" stopColor="#ffb39a" stopOpacity="0" />
      </linearGradient>
      <radialGradient id="pl-horizon">
        <stop offset="0" stopColor="#ffc59a" stopOpacity="0.5" />
        <stop offset="1" stopColor="#ff9a6a" stopOpacity="0" />
      </radialGradient>
      <filter id="pl-arch-blur" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="9" />
      </filter>
    </defs>
    {/* Soft warm glow hugging the inner edge */}
    <path d={`M${ARCH_T} 640V271A${ARCH_IN_R} ${ARCH_IN_R} 0 0 1 271 ${ARCH_T}`} stroke="url(#pl-glow-l)" strokeWidth="16" fill="none" filter="url(#pl-arch-blur)" />
    <path d={`M271 ${ARCH_T}A${ARCH_IN_R} ${ARCH_IN_R} 0 0 1 ${ARCH_IN_X} 271V${ARCH_RIGHT_END}`} stroke="url(#pl-glow-r)" strokeWidth="16" fill="none" filter="url(#pl-arch-blur)" />
    {/* Outer rim */}
    <path d="M1 640V271A270 270 0 0 1 271 1" stroke="url(#pl-stroke-l)" strokeWidth="2" fill="none" />
    <path d={`M271 1A270 270 0 0 1 541 271V${ARCH_RIGHT_END}`} stroke="url(#pl-stroke-r)" strokeWidth="2" fill="none" />
    {/* Inner rim */}
    <path d={`M${ARCH_T} 640V271A${ARCH_IN_R} ${ARCH_IN_R} 0 0 1 271 ${ARCH_T}`} stroke="url(#pl-stroke-l)" strokeWidth="2" fill="none" />
    <path d={`M271 ${ARCH_T}A${ARCH_IN_R} ${ARCH_IN_R} 0 0 1 ${ARCH_IN_X} 271V${ARCH_RIGHT_END}`} stroke="url(#pl-stroke-r)" strokeWidth="2" fill="none" />
    {/* Warm haze where the right leg sinks into the horizon */}
    <ellipse cx={542 - ARCH_T / 2} cy={ARCH_RIGHT_END - 22} rx="92" ry="26" fill="url(#pl-horizon)" />
  </svg>
);

