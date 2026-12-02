import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import { TAB_KEYS, type TabKey } from "./tabs";

type Props = { tab: TabKey; tabHref: (tab: TabKey, all?: boolean) => string; lang: Lang };

// Native links, no client JavaScript. Every tab shows to every viewer.
export function ProfileTabs({ tab, tabHref, lang }: Props) {
  return (
    <nav aria-label={t("profile.tab.nav", lang)} className="mt-6">
      <ul className="flex flex-wrap gap-2">
        {TAB_KEYS.map((key) => (
          <li key={key}>
            <Link
              href={tabHref(key)}
              prefetch={false}
              aria-current={key === tab ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-pill border px-4 aria-[current=page]:border-brand-blue aria-[current=page]:font-semibold aria-[current=page]:text-brand-blue dark:aria-[current=page]:text-link-on-dark"
            >
              {t(`profile.tab.${key}`, lang)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
