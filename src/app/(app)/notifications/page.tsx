import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { MarkAllButton } from "@/features/notifications/mark-all-button";
import { NotificationRow } from "@/features/notifications/notification-row";
import { loadNotificationsPage } from "@/features/notifications/load-page";
import { site } from "@/config/site";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata: Metadata = { title: site.name, robots: { index: false, follow: false } };

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  const [ctx, lang, sp] = await Promise.all([getActingContext(), getInterfaceLanguage(), searchParams]);
  if (!ctx) redirect("/onboarding");
  const { profileId, handle } = ctx.acting;

  const data = await loadNotificationsPage(profileId, handle, sp.before);

  let body;
  if (!data.ok) {
    body = (
      <p role="alert" className="text-destructive">
        {t("notifications.error", lang)}
      </p>
    );
  } else {
    const { shown, olderHref } = data;
    body = (
      <>
        <MarkAllButton hasUnread={shown.some((r) => r.unread)} lang={lang} />
        {shown.length === 0 ? (
          <p className="text-text-secondary">{t("notifications.empty", lang)}</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {shown.map((row) => (
              <NotificationRow key={row.id} row={row} lang={lang} />
            ))}
          </ol>
        )}
        {olderHref && (
          <Link
            href={olderHref}
            prefetch={false}
            className="inline-flex min-h-11 items-center self-start text-brand-blue underline dark:text-link-on-dark focus-visible:outline-2 focus-visible:outline-brand-blue"
          >
            {t("notifications.older", lang)}
          </Link>
        )}
      </>
    );
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("notifications.title", lang)}</h1>
      {body}
    </main>
  );
}
