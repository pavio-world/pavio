import Link from "next/link";
import { Icon } from "@/components/icons";
import { InitialsAvatar } from "@/components/initials-avatar";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { ProfileSwitcher } from "@/components/profile-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import type { getActingContext } from "@/features/acting-as/helper";
import { badgeOf, fillVars } from "@/features/notifications/format";
import { t, type Lang, type StringKey } from "@/lib/i18n";

// `also` lists extra path prefixes that mark the entry as current.
type NavItem = { key: StringKey; href: string; also?: string[] };
// shortcut: Discover has no route yet (it needs a reserved handle and a browse query), so it opens search.
const MAIN: NavItem[] = [
  { key: "nav.home", href: "/home" },
  { key: "nav.discover", href: "/search" },
  { key: "nav.people", href: "/search?type=person" },
  { key: "nav.pages", href: "/search?type=business" },
];
const MENU: NavItem[] = [
  { key: "nav.connections", href: "/connections" },
  { key: "nav.circles", href: "/circles" },
  { key: "nav.vouches", href: "/vouches" },
  { key: "nav.gallery", href: "/gallery" },
  { key: "nav.write", href: "/write" },
  { key: "nav.edit", href: "/edit", also: ["/business/edit"] },
  { key: "home.newBusiness", href: "/business/new" },
];
// prettier-ignore
const SEARCH = { key: "nav.search", href: "/search" } as const;

const isCurrent = (path: string, ...prefixes: string[]) =>
  prefixes.some((p) => path === p || path.startsWith(`${p}/`));

const round = "relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill";

function navItem({ key, href, also = [] }: NavItem, pathname: string, lang: Lang, current = "aria-[current=page]:bg-surface-subtle") {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={isCurrent(pathname, href, ...also) ? "page" : undefined}
      className={`inline-flex min-h-11 w-full items-center rounded-pill px-3 aria-[current=page]:font-semibold ${current}`}
    >
      {t(key, lang)}
    </Link>
  );
}

// No filled highlight: the current icon is simply the solid one, the others are softer.
const bar = "opacity-65 aria-[current=page]:opacity-100 aria-[current=page]:[&>svg]:[stroke-width:2.6]";

function iconLink(href: string, icon: "home" | "search" | "discover" | "bell", label: string, pathname: string, tone = "", badge: string | null = null, spoken: string | null = null) {
  return (
    <Link href={href} prefetch={false} aria-label={label} aria-current={isCurrent(pathname, href) ? "page" : undefined} className={`${round} ${tone}`}>
      <Icon name={icon} />
      {badge && (
        <>
          <span aria-hidden="true" className="absolute end-0 top-0 rounded-pill bg-[#e5364b] px-1.5 text-xs text-white">{badge}</span>
          <span className="sr-only">{spoken}</span>
        </>
      )}
    </Link>
  );
}

// Messages are not built yet, so the control is visible and says so, and does nothing.
function messages(lang: Lang) {
  const label = `${t("nav.messages", lang)} (${t("shell.comingLater", lang)})`;
  return (
    <button type="button" disabled aria-label={label} title={label} className={`${round} opacity-40`}>
      <Icon name="message" />
    </button>
  );
}

type Ctx = NonNullable<Awaited<ReturnType<typeof getActingContext>>>;
type Props = { ctx: Ctx; unread: number | null; pathname: string; lang: Lang; photo?: string };

// Everything under "Me". `own` adds the entries your own profile already has.
export function AccountPanel({ ctx, pathname, lang, own = false }: Omit<Props, "unread" | "photo"> & { own?: boolean }) {
  const items = own ? [{ key: "nav.myPage" as const, href: `/${ctx.acting.handle}` }, ...MENU] : MENU.filter((i) => i.key !== "nav.edit");
  return (
    <div className="grid gap-2">
      <ProfileSwitcher managed={ctx.managed} actingId={ctx.acting.profileId} lang={lang} />
      <ul className="grid gap-1">
        {items.map((item) => (
          <li key={item.key}>{navItem(item, pathname, lang)}</li>
        ))}
      </ul>
      <LanguageSwitcher lang={lang} />
      <ThemeToggle lang={lang} />
      <form action="/auth/sign-out" method="post">
        <Button type="submit" variant="outline" size="sm" className="min-h-11 w-full">
          {t("shell.signOut", lang)}
        </Button>
      </form>
    </div>
  );
}

export function AppNav({ ctx, unread, pathname, lang, photo }: Props) {
  const badge = badgeOf(unread);
  const spoken =
    badge && unread !== null
      ? fillVars(t(unread === 1 ? "notifications.unreadOne" : unread > 9 ? "notifications.unreadMany" : "notifications.unreadOther", lang), { n: unread })
      : null;
  const bell = () => iconLink("/notifications", "bell", t("nav.notifications", lang), pathname, "aria-[current=page]:bg-white/15", badge, spoken);
  const me = `/${ctx.acting.handle}`;
  const avatar = <InitialsAvatar src={photo} name={ctx.acting.displayName} colour="violet" className="size-9 ring-2 ring-white" />;

  return (
    <>
      <header className="relative z-20 mx-auto flex w-full max-w-6xl items-center gap-2 p-3 text-white md:mt-3 md:px-5">
        <Link href="/home" prefetch={false} className="inline-flex min-h-11 items-center">
          <Logo variant="secondary" onImage className="w-28" />
        </Link>
        <nav aria-label={t("shell.nav", lang)} className="hidden md:block">
          <ul className="flex gap-1">
            {MAIN.map((item) => (
              <li key={item.key}>{navItem(item, pathname, lang, "aria-[current=page]:bg-white/15")}</li>
            ))}
          </ul>
        </nav>
        {/* A plain GET form, so nothing is sent until Enter. */}
        <form data-nav-search method="get" action={SEARCH.href} role="search" className="ms-auto hidden min-h-11 w-64 items-center gap-2 rounded-pill border border-white/25 bg-white/15 px-4 backdrop-blur-md focus-within:ring-2 focus-within:ring-white lg:flex">
          <Icon name="search" className="size-5 shrink-0" />
          <input type="search" name="q" aria-label={t("search.q.label", lang)} placeholder={t(SEARCH.key, lang)} enterKeyHint="search" autoComplete="off" maxLength={100} className="w-full min-w-0 bg-transparent text-white outline-none placeholder:text-white/75" />
        </form>
        <div className="ms-auto md:hidden">{bell()}</div>
        <div className="ms-auto hidden items-center gap-1 md:flex lg:ms-0">
          {bell()}
          {messages(lang)}
          {/* key resets the native <details> (closes it) on every navigation */}
          <details key={pathname} className="relative">
            <summary aria-label={t("nav.me", lang)} className={`${round} cursor-pointer list-none`}>
              {avatar}
            </summary>
            <div className="absolute end-0 top-full z-30 mt-2 max-h-[70dvh] w-72 overflow-y-auto rounded-3xl border bg-surface p-3 text-start text-text shadow-xl">
              <AccountPanel ctx={ctx} pathname={pathname} lang={lang} own />
            </div>
          </details>
        </div>
      </header>
      <nav aria-label={t("shell.nav", lang)} className="fixed inset-x-3 bottom-3 z-30 mx-auto flex max-w-md items-center justify-around rounded-pill p-2 text-text glass md:hidden">
        {iconLink("/home", "home", t("nav.home", lang), pathname, bar)}
        {iconLink(SEARCH.href, "search", t(SEARCH.key, lang), pathname, bar)}
        {messages(lang)}
        {/* shortcut: Discover opens search until it has its own page, so it is never marked current. */}
        <Link href="/search" prefetch={false} aria-label={t("nav.discover", lang)} className={`${round} opacity-65`}>
          <Icon name="discover" />
        </Link>
        <Link href={me} prefetch={false} aria-label={t("nav.me", lang)} aria-current={pathname === me ? "page" : undefined} className={round}>
          {avatar}
        </Link>
      </nav>
    </>
  );
}
