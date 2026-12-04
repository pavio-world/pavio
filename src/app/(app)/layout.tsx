import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppNav } from "@/components/app-nav";
import { Backdrop } from "@/components/scene";
import { getActingContext } from "@/features/acting-as/helper";
import { getUnreadCount } from "@/features/notifications/queries";
import { getProfilePhotos } from "@/features/profiles/photos";
import { getOnboardingState } from "@/features/onboarding/queries";
import { getInterfaceLanguage } from "@/lib/i18n/server";

// Gate only: users who are not onboarded can reach nothing in (app) but /onboarding.
// Data stays protected by RLS; this is routing, not security.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const pathname = (await headers()).get("x-pathname") ?? "";
  const onOnboarding = pathname === "/onboarding" || pathname.startsWith("/onboarding/");
  if (!onOnboarding && (await getOnboardingState()) !== "onboarded") redirect("/onboarding");
  if (onOnboarding) {
    return (
      <div className="shell relative isolate min-h-dvh pt-24">
        <Backdrop />
        {children}
      </div>
    );
  }
  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  const unread = await getUnreadCount(ctx.acting.profileId); // null on failure: link without badge
  const photo = (await getProfilePhotos([ctx.acting.profileId])).get(ctx.acting.profileId);
  return (
    <div className="shell relative isolate min-h-dvh pb-24 md:pb-6">
      <Backdrop />
      <AppNav photo={photo} ctx={ctx} unread={unread} pathname={pathname} lang={lang} />
      {children}
    </div>
  );
}
