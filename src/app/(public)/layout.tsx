import Link from "next/link";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { AppNav } from "@/components/app-nav";
import { LanguageSwitcher } from "@/components/language-switcher";
import { Logo } from "@/components/logo";
import { Backdrop } from "@/components/scene";
import { ThemeToggle } from "@/components/theme-toggle";
import { getActingContext } from "@/features/acting-as/helper";
import { getUnreadCount } from "@/features/notifications/queries";
import { getProfilePhotos } from "@/features/profiles/photos";
import { getOnboardingState } from "@/features/onboarding/queries";
import { getInterfaceLanguage } from "@/lib/i18n/server";

// Signed in people get the app navigation here too; visitors get the logo with language and theme.
export default async function PublicLayout({ children }: { children: ReactNode }) {
  const [lang, h] = await Promise.all([getInterfaceLanguage(), headers()]);
  const pathname = h.get("x-pathname") ?? "";
  // /offline is cached once by the service worker, so it must never contain anyone's details.
  // The story viewer is full screen.
  const bare = pathname === "/offline" || pathname.endsWith("/stories");
  const ctx = !bare && (await getOnboardingState()) === "onboarded" ? await getActingContext() : null;
  const unread = ctx ? await getUnreadCount(ctx.acting.profileId) : null;
  const photo = ctx ? (await getProfilePhotos([ctx.acting.profileId])).get(ctx.acting.profileId) : undefined;
  return (
    <div className={`shell relative isolate min-h-dvh ${ctx ? "pb-24 md:pb-6" : "pb-6"}`}>
      <Backdrop />
      {ctx ? (
        <AppNav photo={photo} ctx={ctx} unread={unread} pathname={pathname} lang={lang} />
      ) : (
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 p-3">
          <Link href="/" prefetch={false} className="inline-flex min-h-11 items-center">
            <Logo variant="secondary" onImage className="w-28" />
          </Link>
          <div className="ms-auto flex flex-wrap items-center justify-end gap-6 text-white">
            <LanguageSwitcher lang={lang} />
            <ThemeToggle lang={lang} />
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
