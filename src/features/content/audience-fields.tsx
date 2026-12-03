"use client";
import { useState } from "react";
import { t, type Lang } from "@/lib/i18n";

export type AudienceCircle = { id: string; label: string };
type Audience = "public" | "connections" | "circles";

type Props = {
  circles: AudienceCircle[];
  lang: Lang;
  initial?: { audience: Audience; circleIds: string[] };
};

const AUDIENCES: Audience[] = ["public", "connections", "circles"];
const choice = "flex min-h-11 items-center gap-3";

/** Radio group plus circle checkboxes. At least one circle is required when "circles" is chosen. */
export function AudienceFields({ circles, lang, initial }: Props) {
  const [audience, setAudience] = useState<Audience>(initial?.audience ?? "connections");
  const [picked, setPicked] = useState<string[]>(initial?.circleIds ?? []);
  const needCircle = audience === "circles" && picked.length === 0;

  return (
    <>
      <fieldset className="flex flex-col">
        <legend className="mb-1 font-medium">{t("audience.legend", lang)}</legend>
        {AUDIENCES.map((a) => (
          <label key={a} className={choice}>
            <input type="radio" name="audience" value={a} checked={audience === a} onChange={() => setAudience(a)} className="size-5" />
            {t(`audience.${a}`, lang)}
          </label>
        ))}
      </fieldset>
      {audience === "circles" &&
        (circles.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("audience.noCircles", lang)}</p>
        ) : (
          <fieldset className="flex flex-col">
            <legend className="sr-only">{t("audience.circles", lang)}</legend>
            {circles.map((c) => (
              <label key={c.id} className={choice}>
                <input
                  type="checkbox"
                  name="circleIds"
                  value={c.id}
                  checked={picked.includes(c.id)}
                  onChange={(e) => setPicked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))}
                  className="size-5"
                />
                <span className="min-w-0 break-words">{c.label}</span>
              </label>
            ))}
          </fieldset>
        ))}
      {needCircle && (
        // Hidden required input makes the browser block submit until a circle is chosen.
        <>
          <input type="text" required aria-hidden tabIndex={-1} className="sr-only" value="" onChange={() => {}} />
          <p role="alert" className="text-sm text-destructive">{t("content.error.circlesRequired", lang)}</p>
        </>
      )}
    </>
  );
}
