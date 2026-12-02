import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { ProfileSwitcher } from "@/components/profile-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { getActingContext } from "@/features/acting-as/helper";
import { getOnboardingState } from "@/features/onboarding/queries";
import { t, type StringKey } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
// Entries without href are placeholders: those routes do not exist yet.
// `also` lists extra path prefixes that mark the entry as current.
const NAV: { key: StringKey; href?: string; also?: string[] }[] = [
  { key: "nav.connections", href: "/connections" },
  { key: "nav.circles", href: "/circles" },
  { key: "nav.vouches", href: "/vouches" },
  { key: "nav.edit", href: "/edit", also: ["/business/edit"] },
  { key: "nav.notifications" },
  { key: "nav.search", href: "/search" },
];
const isCurrent = (path: string, ...prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));
// Gate only: users who are not onboarded can reach nothing in (app) but /onboarding.
// Data stays protected by RLS; this is routing, not security.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-pathname") ?? "";
  const onOnboarding = pathname === "/onboarding" || pathname.startsWith("/onboarding/");
  if (!onOnboarding && (await getOnboardingState()) !== "onboarded") redirect("/onboarding");
  if (onOnboarding) return children;
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  return (
    <>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b p-3">
        <Logo variant="wordmark" className="w-24" />
        <ProfileSwitcher managed={ctx.managed} actingId={ctx.acting.profileId} lang={lang} />
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <LanguageSwitcher lang={lang} />
          <ThemeToggle lang={lang} />
          <form action="/auth/sign-out" method="post">
            <Button type="submit" variant="outline" size="sm" className="min-h-11">
              {t("shell.signOut", lang)}
            </Button>
          </form>
        </div>
        <nav aria-label={t("shell.nav", lang)} className="basis-full">
          <ul className="flex flex-wrap gap-2">
            {NAV.map(({ key, href, also = [] }) =>
              href ? (
                <li key={key}>
                  <Link
                    href={href}
                    prefetch={false}
                    aria-current={isCurrent(pathname, href, ...also) ? "page" : undefined}
                    className="inline-flex min-h-11 items-center rounded-pill border px-3 text-brand-blue aria-[current=page]:bg-surface-subtle aria-[current=page]:font-medium"
                  >
                    {t(key, lang)}
                  </Link>
                </li>
              ) : (
                <li key={key} className="min-h-11 content-center rounded-pill border px-3 text-muted-foreground">
                  {t(key, lang)} <span className="text-sm">({t("shell.comingLater", lang)})</span>
                </li>
              ),
            )}
          </ul>
        </nav>
      </header>
      {children}
    </>
  );
}
