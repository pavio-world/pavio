// Line icons drawn here so no icon package is needed. Decorative: give the control its own label.
const PATHS = {
  home: "M3 11.5 12 4l9 7.5M5.5 10v10h4.5v-6h4v6h4.5V10",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 5 5",
  discover: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5-5 2 2-5 5-2Z",
  message: "M12 4c5 0 9 3.2 9 7.5S17 19 12 19c-1 0-2-.1-2.9-.4L4 20.5l1.4-4C3.9 15.2 3 13.4 3 11.5 3 7.2 7 4 12 4Z",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15L6 16Zm4 4.5a2 2 0 0 0 4 0",
  pin: "M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  connect: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 10a7 7 0 0 1 14 0M19 8v6m-3-3h6",
  chat: "M12 4c5 0 9 3.2 9 7.5S17 19 12 19c-1 0-2-.1-2.9-.4L4 20.5l1.4-4C3.9 15.2 3 13.4 3 11.5 3 7.2 7 4 12 4Zm-4 7.5h.01M12 11.5h.01M16 11.5h.01",
  vouch: "M12 14.5a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm-3.8-1.4L6.8 21.5l5.2-2.8 5.2 2.8-1.4-8.4",
  pinSolid: "M12 22s7.5-6.4 7.5-12.5a7.5 7.5 0 1 0-15 0C4.5 15.6 12 22 12 22Zm0-9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18",
  chevron: "m6 9 6 6 6-6",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2.5v2.5m0 14v2.5M2.5 12H5m14 0h2.5M5.3 5.3 7 7m10 10 1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
} as const;

export function Icon({ name, className = "size-6" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === "dots" ? 4.2 : 1.8} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={PATHS[name]} {...(name === "pinSolid" && { fill: "currentColor", fillRule: "evenodd" as const, stroke: "none" })} />
    </svg>
  );
}
