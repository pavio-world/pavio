import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { listCircles } from "@/features/circles/queries";
import { normaliseHandle } from "@/features/profiles/handle";
import { getPublicProfile } from "@/features/profiles/queries";
import { getMyRelationships } from "@/features/relationships/queries";
import { getVouchState } from "@/features/vouches/queries";
import { VouchForm } from "@/features/vouches/vouch-form";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Pavio", robots: { index: false, follow: false } };

// No loading.tsx under /vouches: notFound() must answer 404 before streaming starts.
export default async function NewVouchPage({ searchParams }: { searchParams: Promise<{ to?: string | string[] }> }) {
  const raw = (await searchParams).to;
  const handle = typeof raw === "string" ? normaliseHandle(raw) : null;
  if (!handle) notFound();
  const profile = await getPublicProfile(handle);
  if (!profile) notFound();

  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  const acting = ctx.acting.profileId;

  const [rels, all] = await Promise.all([getMyRelationships(acting), listCircles(acting)]);
  const row = rels.find((r) => r.other_profile_id === profile.id);
  const { state } = await getVouchState(
    { kind: "onboarded", actingId: acting, actingType: ctx.acting.type, managedIds: ctx.managed.map((m) => m.profileId) },
    { id: profile.id, type: profile.type },
    row ? { type: row.type, direction: row.direction as "outgoing" | "incoming", status: row.status } : null,
  );
  if (state !== "vouch") redirect(`/${profile.handle}`);

  const circles = all.map((c) => ({
    id: c.id,
    label: c.is_all_followers ? t("circles.allFollowers", lang) : c.private_name,
  }));

  return (
    <main className="mx-auto max-w-2xl p-4">
      <VouchForm
        key={`new:${profile.id}:${acting}`}
        circles={circles}
        initial={{ body: "", audience: "public", circleIds: [] }}
        subjectId={profile.id}
        subjectName={profile.display_name}
        subjectHandle={profile.handle}
        lang={lang}
      />
    </main>
  );
}
