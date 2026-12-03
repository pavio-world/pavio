import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { MarkAllButton } from "@/features/notifications/mark-all-button";
import { NotificationRow } from "@/features/notifications/notification-row";
import { cursorOf, parseCursor } from "@/features/notifications/cursor";
import { listNotifications } from "@/features/notifications/queries";
import { buildRow } from "@/features/notifications/view-model";
import { getCardProfiles } from "@/features/profiles/card-profiles";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Pavio", robots: { index: false, follow: false } };

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  const [ctx, lang, sp] = await Promise.all([getActingContext(), getInterfaceLanguage(), searchParams]);
  if (!ctx) redirect("/onboarding");
  const { profileId, handle } = ctx.acting;

  const result = await listNotifications(profileId, parseCursor(sp.before));

  let body;
  if (!result.ok) {
    body = (
      <p role="alert" className="text-destructive">
        {t("notifications.error", lang)}
      </p>
    );
  } else {
    const actorIds = [...new Set(result.rows.flatMap((r) => (r.actor_profile_id ? [r.actor_profile_id] : [])))];
    const cards = await getCardProfiles(actorIds);
    const shown = result.rows.flatMap((raw) => {
      const row = buildRow(raw, cards, handle);
      return row ? [row] : [];
    });
    const last = result.rows[result.rows.length - 1];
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
        {result.hasMore && last && (
          <Link
            href={`/notifications?before=${encodeURIComponent(cursorOf(last))}`}
            prefetch={false}
            className="inline-flex min-h-11 items-center self-start text-brand-blue underline focus-visible:outline-2 focus-visible:outline-brand-blue"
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
