import Link from "next/link";
import { t, type Lang } from "@/lib/i18n";
import { TAB_KEYS, type TabKey } from "./tabs";

type Props = { tab: TabKey; tabHref: (tab: TabKey, all?: boolean) => string; lang: Lang };

// Native links, no client JavaScript. Every tab shows to every viewer.
export function ProfileTabs({ tab, tabHref, lang }: Props) {
  return (
    <nav aria-label={t("profile.tab.nav", lang)} className="rounded-3xl p-1 glass lg:hidden">
      <ul className="grid grid-cols-4">
        {TAB_KEYS.map((key) => (
          <li key={key}>
            <Link
              href={tabHref(key)}
              prefetch={false}
              aria-current={key === tab ? "page" : undefined}
              className="flex min-h-11 items-center justify-center border-b-2 border-transparent text-sm aria-[current=page]:border-brand-blue aria-[current=page]:font-semibold aria-[current=page]:text-brand-blue dark:aria-[current=page]:text-link-on-dark"
            >
              {t(`profile.tab.${key}`, lang)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
