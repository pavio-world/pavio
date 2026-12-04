import type { ReactNode } from "react";
import { t, type Lang } from "@/lib/i18n";
import type { RingState } from "./view-model";

// Unseen is thicker (2 px) and brand blue; seen is thinner (1 px) and neutral, so state is not colour only.
export const RING_CLASSES: Record<Exclude<RingState, "none">, string> = {
  unseen: "rounded-full p-0.5 ring-2 ring-[#2850F0]",
  seen: "rounded-full p-px ring-1 ring-[#8A8175]",
};

export const ringLabel = (state: Exclude<RingState, "none">, name: string, lang: Lang): string =>
  t(state === "unseen" ? "story.ring.unseen" : "story.ring.seen", lang).replace("{name}", name);

export function StoryRing({
  state, name, lang, children,
}: { state: RingState; name: string; lang: Lang; children: ReactNode }) {
  if (state === "none") return <>{children}</>;
  return (
    <span role="img" aria-label={ringLabel(state, name, lang)} className={`inline-flex ${RING_CLASSES[state]}`}>
      {children}
    </span>
  );
}
