import type { Metadata } from "next";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { t } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { LegalPage } from "@/features/legal/legal-page";

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getInterfaceLanguage();
  return pageMetadata({ title: t("landing.s.foot.privacy", lang), path: "/privacy", lang });
}
export default function Page() {
  return <LegalPage doc="privacy" />;
}
