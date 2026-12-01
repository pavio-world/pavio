"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { parseLanguage, t } from "@/lib/i18n";
const subscribe = () => () => {};
// Shows no error detail (Req 10.12). The language comes from the <html lang> the root layout set.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const lang = useSyncExternalStore(
    subscribe,
    () => parseLanguage(document.documentElement.lang),
    () => "en" as const,
  );
  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-sm flex-col items-center justify-center gap-4 p-4 text-center">
      <h1 className="font-heading text-2xl">{t("error.pageTitle", lang)}</h1>
      <p>{t("error.pageBody", lang)}</p>
      <Button size="lg" onClick={reset}>
        {t("error.retry", lang)}
      </Button>
      <Button asChild variant="outline" size="lg">
        <Link href="/">{t("error.backHome", lang)}</Link>
      </Button>
    </main>
  );
}
