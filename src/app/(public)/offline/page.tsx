import { t } from "@/lib/i18n";

// Precached once for everyone, so it shows both languages instead of reading a language cookie.
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-[60dvh] w-full max-w-sm flex-col items-center justify-center gap-6 p-4 text-center">
      {(["en", "sw"] as const).map((lang) => (
        <section key={lang} lang={lang} className="flex flex-col gap-2">
          <h1 className="font-heading text-2xl">{t("offline.title", lang)}</h1>
          <p>{t("offline.body", lang)}</p>
        </section>
      ))}
    </main>
  );
}
