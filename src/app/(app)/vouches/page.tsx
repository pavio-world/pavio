import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { getActingContext } from "@/features/acting-as/helper";
import { getCardProfiles } from "@/features/profiles/card-profiles";
import { getReceivedVouches, getVouchAudience, getWrittenVouches } from "@/features/vouches/queries";
import { ReceivedList } from "@/features/vouches/received-list";
import { toReceivedRow, toWrittenRow } from "@/features/vouches/view-models";
import { WrittenList } from "@/features/vouches/written-list";
import { t, type Lang } from "@/lib/i18n";
import { fill } from "@/lib/i18n/fill";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError } from "@/lib/supabase/errors";

export const metadata: Metadata = { title: "Pavio", robots: { index: false, follow: false } };

const TabSchema = z.enum(["written", "received"]).catch("written");
const TOP8_MAX = 8;

// No loading.tsx under /vouches: the fallback lives in the page so notFound() on child routes still answers 404.
export default async function VouchesPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  const [{ tab: rawTab }, ctx, lang] = await Promise.all([searchParams, getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  const tab = TabSchema.parse(rawTab);

  const tabs = ["written", "received"] as const;
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <h1 className="font-heading text-2xl">{t("nav.vouches", lang)}</h1>
      <nav aria-label={t("vouch.tabs.label", lang)} className="flex gap-2">
        {tabs.map((k) => (
          <Link
            key={k}
            href={`/vouches?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-4 ${
              tab === k ? "bg-brand-blue text-white" : "bg-surface-subtle text-text"
            }`}
          >
            {t(`vouch.tab.${k}`, lang)}
          </Link>
        ))}
      </nav>
      {tab === "written" && (
        <Suspense fallback={<p role="status">{t("vouch.loading", lang)}</p>}>
          <WrittenTab authorId={ctx.acting.profileId} lang={lang} />
        </Suspense>
      )}
      {tab === "received" && (
        <Suspense fallback={<p role="status">{t("vouch.loading", lang)}</p>}>
          <ReceivedTab subjectId={ctx.acting.profileId} lang={lang} />
        </Suspense>
      )}
    </main>
  );
}

async function ReceivedTab({ subjectId, lang }: { subjectId: string; lang: Lang }) {
  let rows;
  try {
    const vouches = await getReceivedVouches(subjectId);
    const profiles = await getCardProfiles([...new Set(vouches.map((v) => v.authorId))]);
    rows = vouches
      .map((v) => toReceivedRow(v, profiles.get(v.authorId) ?? null))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  } catch (e) {
    logDbError("vouches.received", e as { code?: string });
    return (
      <p role="alert" className="rounded-xl bg-[#FBE8E8] p-4 text-[#9E2626]">
        {t("vouch.error.load", lang)}{" "}
        <Link href="/vouches?tab=received" className="underline">
          {t("error.retry", lang)}
        </Link>
      </p>
    );
  }

  if (rows.length === 0) return <p>{t("vouch.received.empty", lang)}</p>;
  return (
    <>
      <p className="text-text-secondary">{t("vouch.received.note", lang)}</p>
      <ReceivedList rows={rows} lang={lang} />
    </>
  );
}

async function WrittenTab({ authorId, lang }: { authorId: string; lang: Lang }) {
  let rows;
  try {
    const vouches = await getWrittenVouches(authorId);
    const featured = vouches.filter((v) => v.position !== null);
    // Only the boolean is kept: the audience itself never leaves this function.
    const narrowedFlags = await Promise.all(
      featured.map(async (v) => [v.id, (await getVouchAudience(v.id))?.audience !== "public"] as const),
    );
    const narrowed = new Map(narrowedFlags);
    const profiles = await getCardProfiles([...new Set(vouches.map((v) => v.subjectId))]);
    rows = vouches
      .map((v) => toWrittenRow(v, profiles.get(v.subjectId) ?? null, narrowed.get(v.id) ?? false))
      .sort((a, b) => {
        if (a.position !== null && b.position !== null) return a.position - b.position;
        if (a.position !== null) return -1;
        if (b.position !== null) return 1;
        return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0;
      });
  } catch (e) {
    logDbError("vouches.written", e as { code?: string });
    return (
      <p role="alert" className="rounded-xl bg-[#FBE8E8] p-4 text-[#9E2626]">
        {t("vouch.error.load", lang)}{" "}
        <Link href="/vouches?tab=written" className="underline">
          {t("error.retry", lang)}
        </Link>
      </p>
    );
  }

  if (rows.length === 0) {
    return (
      <p>
        {t("vouch.written.empty", lang)}{" "}
        <Link href="/connections" className="text-brand-blue dark:text-link-on-dark underline">
          {t("nav.connections", lang)}
        </Link>
      </p>
    );
  }
  const count = rows.filter((r) => r.position !== null).length;
  return (
    <>
      <p className="text-text-secondary">{fill(t("vouch.written.count", lang), Math.min(count, TOP8_MAX))}</p>
      <WrittenList rows={rows} lang={lang} />
    </>
  );
}
