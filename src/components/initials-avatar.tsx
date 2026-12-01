import type { Database } from "@/lib/supabase/types";

type DotColour = Database["public"]["Enums"]["dot_colour"];

// Literal class names so Tailwind generates them.
const BG: Record<DotColour, string> = {
  terracotta: "bg-dot-terracotta",
  cherry: "bg-dot-cherry",
  mustard: "bg-dot-mustard",
  jade: "bg-dot-jade",
  lagoon: "bg-dot-lagoon",
  violet: "bg-dot-violet",
};

export function initialsOf(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => Array.from(w)[0]!.toUpperCase()).join("");
}

// Text colour is picked per dot for 4.5:1: black everywhere except white on light cherry.
// Decorative: the name is always rendered as text next to it.
export function InitialsAvatar({ name, colour, className = "" }: { name: string; colour: DotColour; className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${colour === "cherry" ? "text-white dark:text-black" : "text-black"} ${BG[colour]} ${className}`}>
      {initialsOf(name)}
    </span>
  );
}
