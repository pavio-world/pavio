"use client";
import { useRef, useState, useTransition } from "react";
import { switchActingProfile } from "@/features/acting-as/actions";
import type { Managed } from "@/features/acting-as/helper";
import { t, type Lang } from "@/lib/i18n";

function Label({ profile, lang }: { profile: Managed; lang: Lang }) {
  return (
    <>
      <span className="font-medium">{profile.displayName}</span>{" "}
      <span className="text-muted-foreground">
        @{profile.handle} · {t(profile.type === "person" ? "switcher.person" : "switcher.business", lang)}
      </span>
    </>
  );
}

export function ProfileSwitcher({ managed, actingId, lang }: { managed: Managed[]; actingId: string; lang: Lang }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const details = useRef<HTMLDetailsElement>(null);
  const acting = managed.find((m) => m.profileId === actingId) ?? managed[0];

  // One managed profile: nothing to choose, so no list.
  if (managed.length <= 1) {
    return <p aria-label={t("switcher.label", lang)}><Label profile={acting} lang={lang} /></p>;
  }

  function choose(id: string) {
    if (id === actingId) return void details.current?.removeAttribute("open");
    startTransition(async () => {
      const result = await switchActingProfile(id);
      if (result.ok) {
        setError(null);
        details.current?.removeAttribute("open");
      } else setError(result.message);
    });
  }

  return (
    <details ref={details} className="relative">
      <summary className="flex min-h-11 cursor-pointer items-center">
        <span className="sr-only">{t("switcher.label", lang)}: </span>
        <Label profile={acting} lang={lang} />
      </summary>
      <ul className="absolute z-10 mt-1 min-w-64 rounded-xl border bg-background p-1 shadow-md">
        {managed.map((m) => (
          <li key={m.profileId}>
            <button
              type="button"
              disabled={pending}
              aria-current={m.profileId === actingId ? "true" : undefined}
              onClick={() => choose(m.profileId)}
              className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left hover:bg-muted aria-[current=true]:bg-muted"
            >
              <span aria-hidden className="w-4">{m.profileId === actingId ? "✓" : ""}</span>
              <span><Label profile={m} lang={lang} /></span>
            </button>
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
