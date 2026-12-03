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
import { badgeOf, fillVars } from "@/features/notifications/format";
import { getUnreadCount } from "@/features/notifications/queries";
import { getOnboardingState } from "@/features/onboarding/queries";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
// `also` lists extra path prefixes that mark the entry as current.
type NavItem = { key: StringKey; href: string; also?: string[] };
const NAV: NavItem[] = [
  { key: "nav.connections", href: "/connections" },
  { key: "nav.circles", href: "/circles" },
  { key: "nav.vouches", href: "/vouches" },
  { key: "nav.search", href: "/search" },
  { key: "nav.notifications", href: "/notifications" },
];
const MORE: NavItem[] = [
  { key: "nav.gallery", href: "/gallery" },
  { key: "nav.write", href: "/write" },
  { key: "nav.edit", href: "/edit", also: ["/business/edit"] },
];
const isCurrent = (path: string, ...prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));
function navItem({ key, href, also = [] }: NavItem, pathname: string, lang: Lang, unread: number | null = null) {
  const badge = href === "/notifications" ? badgeOf(unread) : null;
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={isCurrent(pathname, href, ...also) ? "page" : undefined}
      className="inline-flex min-h-11 items-center rounded-pill border px-3 text-brand-blue dark:text-link-on-dark aria-[current=page]:bg-surface-subtle aria-[current=page]:font-medium"
    >
      {t(key, lang)}
      {badge && unread !== null && (
        <>
          <span aria-hidden="true" className="ms-2 rounded-pill bg-brand-blue px-2 text-sm text-white">
            {badge}
          </span>
          <span className="sr-only">
            {fillVars(
              t(unread === 1 ? "notifications.unreadOne" : unread > 9 ? "notifications.unreadMany" : "notifications.unreadOther", lang),
              { n: unread },
            )}
          </span>
        </>
      )}
    </Link>
  );
}
// Gate only: users who are not onboarded can reach nothing in (app) but /onboarding.
// Data stays protected by RLS; this is routing, not security.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-pathname") ?? "";
  const onOnboarding = pathname === "/onboarding" || pathname.startsWith("/onboarding/");
  if (!onOnboarding && (await getOnboardingState()) !== "onboarded") redirect("/onboarding");
  if (onOnboarding) return children;
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  const unread = await getUnreadCount(ctx.acting.profileId); // null on failure: link without badge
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
          <ul className="flex flex-wrap items-start gap-2">
            {NAV.map((item) => (
              <li key={item.key}>{navItem(item, pathname, lang, unread)}</li>
            ))}
            <li>
              {/* key resets the native <details> (closes it) on every navigation */}
              <details key={pathname} className="relative">
                <summary className="inline-flex min-h-11 cursor-pointer items-center rounded-pill border px-3 text-brand-blue dark:text-link-on-dark">
                  {t("nav.more", lang)}
                </summary>
                <ul className="absolute start-0 z-10 mt-1 grid min-w-44 gap-1 rounded-xl border bg-surface p-2 shadow-md">
                  {MORE.map((item) => (
                    <li key={item.key}>{navItem(item, pathname, lang)}</li>
                  ))}
                </ul>
              </details>
            </li>
          </ul>
        </nav>
      </header>
      {children}
    </>
  );
}
