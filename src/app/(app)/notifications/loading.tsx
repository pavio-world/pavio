import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export default async function Loading() {
  const lang = await getInterfaceLanguage();
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <p role="status">{t("notifications.loading", lang)}</p>
    </main>
  );
}
