import type { ReactNode } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { z } from "zod";
import { getCardProfiles, type CardProfile } from "@/features/profiles/card-profiles";
import { getPageRows } from "@/features/profiles/page-rows";
import { isPrefetchRequest } from "@/features/search/decision";
import { groupRows } from "@/features/view-as/group-rows";
import { SectionList } from "@/features/view-as/section-list";
import { OwnerPrompt } from "@/features/vouches/owner-prompt";
import { getVouchState } from "@/features/vouches/queries";
import { t } from "@/lib/i18n";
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
const noticeSchema = z.enum(["sent", "saved"]);

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ vouch?: string | string[] }>;
}) {
  const handle = normaliseHandle((await params).handle);
  if (!handle) notFound();
  const profile = await getPublicProfile(handle);
  if (!profile) notFound();
  const notice = noticeSchema.safeParse((await searchParams).vouch).data;
  const prefetch = isPrefetchRequest(await headers());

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

  // Same context as above: the viewer id is never a parameter, header or cookie value.
  const viewerId = viewer.kind === "onboarded" ? viewer.actingId : null;
  const page = { id: profile.id, type: profile.type };
  const [pageRows, vouch] = await Promise.all([
    getPageRows(profile.id, viewerId, { prefetch }),
    getVouchState(viewer, page, rel, { prefetch }),
  ]);

  let sections: ReactNode;
  if (!pageRows.ok) {
    sections = <p role="alert">{t("error.generic", lang)}</p>;
  } else {
    const groups = groupRows(pageRows.rows);
    const ids = new Set<string>();
    for (const r of [...groups.top8, ...groups.received]) {
      if (r.author_profile_id) ids.add(r.author_profile_id);
      if (r.subject_profile_id) ids.add(r.subject_profile_id);
    }
    const profiles = ids.size ? await getCardProfiles([...ids]) : new Map<string, CardProfile>();
    sections = (
      <SectionList
        groups={groups}
        profiles={profiles}
        lang={lang}
        sections={["top8", "received"]}
        showEmpty={false}
        headings={{
          top8: profile.type === "business" ? "vouch.section.top8Business" : "vouch.section.top8",
          received: "vouch.section.received",
        }}
        top8Prompt={
          viewerId === profile.id ? <OwnerPrompt pageType={profile.type} lang={lang} /> : undefined
        }
      />
    );
  }

  return (
    <PublicProfile
      profile={profile}
      counts={counts}
      buttonState={decideButton(viewer, page, rel)}
      editHref={editHref}
      viewAsHref={viewAsHref}
      lang={lang}
      relationshipId={row?.relationship_id ?? null}
      vouchState={vouch.state}
      vouchId={vouch.vouchId}
    >
      {notice && <p role="status">{t(`vouch.notice.${notice}`, lang)}</p>}
      {sections}
    </PublicProfile>
  );
}
