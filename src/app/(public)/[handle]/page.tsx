import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getActingContext } from "@/features/acting-as/helper";
import { getOnboardingInfo } from "@/features/onboarding/queries";
import { normaliseHandle } from "@/features/profiles/handle";
import { PublicProfile } from "@/features/profiles/public-profile";
import { getPublicProfile, getRelationshipCounts } from "@/features/profiles/queries";
import { decideButton, type ButtonViewer } from "@/features/relationships/button-state";
import { getMyRelationships } from "@/features/relationships/queries";
import { getInterfaceLanguage } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Pavio", robots: { index: false, follow: false } };

// No loading.tsx in this folder: notFound() must answer 404 before streaming starts.
export default async function ProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const handle = normaliseHandle((await params).handle);
  if (!handle) notFound();
  const profile = await getPublicProfile(handle);
  if (!profile) notFound();

  const [counts, info, lang] = await Promise.all([
    getRelationshipCounts(profile.id),
    getOnboardingInfo(),
    getInterfaceLanguage(),
  ]);

  let viewer: ButtonViewer = { kind: "signed_out" };
  let rel = null;
  let row: Awaited<ReturnType<typeof getMyRelationships>>[number] | undefined;
  let editHref: string | null = null;
  let viewAsHref: string | null = null;
  if (info.userId) {
    viewer = { kind: "needs_setup" };
    const ctx = info.state === "onboarded" ? await getActingContext() : null;
    if (ctx) {
      viewer = {
        kind: "onboarded",
        actingId: ctx.acting.profileId,
        actingType: ctx.acting.type,
        managedIds: ctx.managed.map((m) => m.profileId),
      };
      row = (await getMyRelationships(ctx.acting.profileId)).find(
        (r) => r.other_profile_id === profile.id,
      );
      rel = row
        ? { type: row.type, direction: row.direction as "outgoing" | "incoming", status: row.status }
        : null;
      if (ctx.acting.profileId === profile.id) {
        editHref = profile.type === "person" ? "/edit" : "/business/edit";
        viewAsHref = "/view-as";
      }
    }
  }

  return (
    <PublicProfile
      profile={profile}
      counts={counts}
      buttonState={decideButton(viewer, { id: profile.id, type: profile.type }, rel)}
      editHref={editHref}
      viewAsHref={viewAsHref}
      lang={lang}
      relationshipId={row?.relationship_id ?? null}
    />
  );
}
