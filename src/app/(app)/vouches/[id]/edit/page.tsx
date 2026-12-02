import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { listCircles } from "@/features/circles/queries";
import { getCardProfiles } from "@/features/profiles/card-profiles";
import { getPublicProfile } from "@/features/profiles/queries";
import { getMyRelationships } from "@/features/relationships/queries";
import { getVouchAudience, getVouchForEdit, getVouchState } from "@/features/vouches/queries";
import { VouchForm } from "@/features/vouches/vouch-form";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Pavio", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// No loading.tsx under /vouches: notFound() must answer 404 before streaming starts.
export default async function EditVouchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const [ctx, lang] = await Promise.all([getActingContext(), getInterfaceLanguage()]);
  if (!ctx) redirect("/onboarding");
  const acting = ctx.acting.profileId;

  // getVouchForEdit filters to the author, so another author's vouch reads as missing.
  const [vouch, audience, all] = await Promise.all([getVouchForEdit(id, acting), getVouchAudience(id), listCircles(acting)]);
  if (!vouch || !audience) notFound();

  const card = (await getCardProfiles([vouch.subjectId])).get(vouch.subjectId);
  const subject = card && (await getPublicProfile(card.handle));
  if (!subject) notFound();

  const rels = await getMyRelationships(acting);
  const row = rels.find((r) => r.other_profile_id === subject.id);
  const { state } = await getVouchState(
    { kind: "onboarded", actingId: acting, actingType: ctx.acting.type, managedIds: ctx.managed.map((m) => m.profileId) },
    { id: subject.id, type: subject.type },
    row ? { type: row.type, direction: row.direction as "outgoing" | "incoming", status: row.status } : null,
  );
  if (state !== "edit") redirect(`/${subject.handle}`);

  const circles = all.map((c) => ({
    id: c.id,
    label: c.is_all_followers ? t("circles.allFollowers", lang) : c.private_name,
  }));
  const circleIds = audience.audience === "circles" ? audience.circleIds : [];
  // A reload remounts the form with what is stored.
  const snapshot = `${vouch.body}|${audience.audience}|${[...circleIds].sort().join(",")}`;

  return (
    <main className="mx-auto max-w-2xl p-4">
      <VouchForm
        key={snapshot}
        vouchId={vouch.id}
        circles={circles}
        initial={{ body: vouch.body, audience: audience.audience as "public" | "connections" | "circles", circleIds }}
        subjectId={subject.id}
        subjectName={subject.display_name}
        subjectHandle={subject.handle}
        lang={lang}
      />
    </main>
  );
}
