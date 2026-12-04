import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Landing } from "@/features/landing/landing";
import { getOnboardingInfo } from "@/features/onboarding/queries";
import { SearchBox } from "@/features/search/search-box";
import { t } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return pageMetadata({ path: "/", lang: await getInterfaceLanguage() });
}
export default async function LandingPage() {
  const info = await getOnboardingInfo();
  // A signed-in user never sees the landing page (Req 10.2, 5.15).
  if (info.userId) redirect(info.state === "onboarded" ? "/home" : "/onboarding");
  const lang = await getInterfaceLanguage();
  return <Landing lang={lang} search={<SearchBox lang={lang} pill={t("landing.searchPlaceholder", lang)} />} />;
}
