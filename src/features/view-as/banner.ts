import { t, type Lang } from "@/lib/i18n";
import type { SimulatedViewer } from "./types";

// A prefix and a name, because t() has no placeholders. No circle data.
export function bannerParts(viewer: SimulatedViewer, lang: Lang): { prefix: string; who: string } {
  return {
    prefix: t("viewAs.banner.prefix", lang),
    who: viewer.kind === "stranger" ? t("viewAs.banner.stranger", lang) : viewer.displayName,
  };
}

export function bannerText(viewer: SimulatedViewer, lang: Lang): string {
  const { prefix, who } = bannerParts(viewer, lang);
  return `${prefix} ${who}`;
}
