import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { getInterfaceLanguage } from "@/lib/i18n/server";
export async function generateMetadata(): Promise<Metadata> {
  const lang = await getInterfaceLanguage();
  return pageMetadata({ title: t("error.notFoundTitle", lang), path: "/", lang, robots: { index: false, follow: false } });
}
// One response for "missing" and "not allowed", so the two cases look identical (Req 10.10, 10.11).
export default async function NotFound() {
  const lang = await getInterfaceLanguage();
  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-sm flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="font-heading text-2xl">{t("error.notFoundTitle", lang)}</h1>
      <p>{t("error.notFoundBody", lang)}</p>
      <Button asChild size="lg">
        <Link href="/">{t("error.backHome", lang)}</Link>
      </Button>
      <Button asChild size="lg" variant="outline">
        <Link href="/search" prefetch={false}>
          {t("search.entry.notFound", lang)}
        </Link>
      </Button>
    </main>
  );
}
