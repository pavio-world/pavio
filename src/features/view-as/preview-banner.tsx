import Link from "next/link";
import { Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t, type Lang } from "@/lib/i18n";
import { bannerParts } from "./banner";
import type { SimulatedViewer } from "./types";

type Props = { viewer: SimulatedViewer; handle: string; lang: Lang };

export function PreviewBanner({ viewer, handle, lang }: Props) {
  const { prefix, who } = bannerParts(viewer, lang);
  return (
    <section
      aria-label={t("viewAs.banner.label", lang)}
      className="sticky top-0 z-20 flex flex-col gap-2 rounded-card border-2 border-brand-blue bg-surface-subtle/95 p-3 backdrop-blur"
    >
      <p className="flex items-center gap-2">
        <Eye className="size-5 shrink-0" aria-hidden="true" />
        <span>
          {prefix} <strong>{who}</strong>
        </span>
      </p>
      <p className="text-sm">{t("viewAs.banner.note", lang)}</p>
      <div className="flex flex-wrap gap-2">
        <a
          href="#viewer-picker"
          className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand-blue dark:text-link-on-dark underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-blue"
        >
          {t("viewAs.banner.change", lang)}
        </a>
        <Button asChild variant="outline">
          <Link href={`/${handle}`}>{t("viewAs.banner.leave", lang)}</Link>
        </Button>
      </div>
    </section>
  );
}
