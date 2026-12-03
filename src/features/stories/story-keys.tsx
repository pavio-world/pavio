"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

type Props = { prev: string | null; next: string; close: string };

/** Pure mapping so it can be tested: the same hrefs the visible links use. */
export function hrefForKey(key: string, { prev, next, close }: Props): string | null {
  if (key === "ArrowLeft") return prev;
  if (key === "ArrowRight") return next;
  if (key === "Escape") return close;
  return null;
}

/** Keyboard shortcuts for the viewer. The links work without it. */
export function StoryKeys(props: Props) {
  const router = useRouter();
  const { prev, next, close } = props;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      // Leave keys to an open confirm dialog and to text fields.
      if (document.querySelector("dialog[open]")) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const href = hrefForKey(e.key, { prev, next, close });
      if (!href) return;
      e.preventDefault();
      router.push(href);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, prev, next, close]);
  return null;
}
