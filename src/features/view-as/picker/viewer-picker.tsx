"use client";

import { useState } from "react";
import { t, type Lang } from "@/lib/i18n";
import type { ViewerOption } from "../types";
import type { CircleFilterEntry } from "./circle-filter";

type Props = {
  options: readonly ViewerOption[];
  circles: readonly CircleFilterEntry[];
  selectedId: string | null;
  lang: Lang;
};

const control =
  "min-h-11 w-full rounded-md border border-input bg-background px-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue";

export function ViewerPicker({ options, circles, selectedId, lang }: Props) {
  const [circleKey, setCircleKey] = useState("");
  const circle = circles.find((c) => c.key === circleKey);
  const visible = circle ? options.filter((o) => circle.memberIds.includes(o.profileId)) : options;
  const selected = visible.some((o) => o.profileId === selectedId) ? selectedId! : "";
  return (
    <form
      method="get"
      action="/view-as"
      id="viewer-picker"
      tabIndex={-1}
      aria-labelledby="viewer-picker-legend"
      className="scroll-mt-24 outline-none"
    >
      <fieldset className="flex flex-col gap-3">
        <legend id="viewer-picker-legend" className="mb-2 font-medium">
          {t("viewAs.picker.legend", lang)}
        </legend>
        <p className="text-sm text-muted-foreground">{t("viewAs.picker.strangerNote", lang)}</p>
        {options.length === 0 && (
          <p className="text-sm text-muted-foreground">{t("viewAs.picker.noViewers", lang)}</p>
        )}
        {circles.length > 0 && (
          <>
            <label htmlFor="circle-filter" className="text-sm font-medium">
              {t("viewAs.picker.circleLabel", lang)}
            </label>
            <select
              id="circle-filter"
              className={control}
              value={circleKey}
              onChange={(e) => setCircleKey(e.target.value)}
            >
              <option value="">{t("viewAs.picker.circleAll", lang)}</option>
              {circles.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </>
        )}
        <label htmlFor="viewer-select" className="text-sm font-medium">
          {t("viewAs.picker.viewerLabel", lang)}
        </label>
        <select id="viewer-select" name="viewer" key={circleKey} defaultValue={selected} className={control}>
          <option value="">{t("viewAs.picker.stranger", lang)}</option>
          {visible.map((o) => (
            <option key={o.profileId} value={o.profileId}>
              {`${o.displayName} (@${o.handle}) · ${t(`viewAs.kind.${o.kind}`, lang)}`}
            </option>
          ))}
        </select>
        {circle && visible.length === 0 && (
          <p role="status" className="text-sm text-muted-foreground">
            {t("viewAs.picker.circleEmpty", lang)}
          </p>
        )}
        <button
          type="submit"
          className="min-h-11 w-full rounded-pill bg-brand-blue px-4 font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue focus-visible:ring-offset-2"
        >
          {t("viewAs.picker.submit", lang)}
        </button>
      </fieldset>
    </form>
  );
}
