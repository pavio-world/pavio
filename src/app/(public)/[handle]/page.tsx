import type { ReactNode } from "react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { AccountPanel } from "@/components/app-nav";
import { getCardProfiles, type CardProfile } from "@/features/profiles/card-profiles";
import { getPageRows } from "@/features/profiles/page-rows";
import { isPrefetchRequest } from "@/features/search/decision";
import { groupRows } from "@/features/view-as/group-rows";
import { signPageMedia } from "@/features/profiles/page-media";
import { ProfileSections } from "@/features/profiles/profile-sections";
import { parseAll, parseTab } from "@/features/profiles/tabs";
import { getVouchState } from "@/features/vouches/queries";
import { t } from "@/lib/i18n";
import { pageMetadata } from "@/lib/seo";
import { getActingContext } from "@/features/acting-as/helper";
import { getOnboardingInfo } from "@/features/onboarding/queries";
import { normaliseHandle } from "@/features/profiles/handle";
import { PublicProfile } from "@/features/profiles/public-profile";
import { getPublicProfile, getRelationshipCounts } from "@/features/profiles/queries";
import { decideButton, type ButtonViewer } from "@/features/relationships/button-state";
import { getMyRelationships } from "@/features/relationships/queries";
import { resolveProfileRing } from "@/features/stories/profile-ring";
import type { RingState } from "@/features/stories/view-model";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { recordView, shouldRecordView } from "@/features/notifications/record-view";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const lang = await getInterfaceLanguage();
  const handle = normaliseHandle((await params).handle);
  const profile = handle ? await getPublicProfile(handle) : null;
  if (!profile) return pageMetadata({ title: t("error.notFoundTitle", lang), path: "/", lang, robots: { index: false, follow: false } });
  const details = profile.business_details;
  const category = (Array.isArray(details) ? details[0] : details)?.category;
  const what = category || profile.what_i_do.slice(0, 3).join(", ");
  const place = [profile.city, profile.country].filter(Boolean).join(", ");
  const description = [what, place].filter(Boolean).join(" · ") || profile.bio?.slice(0, 160) || undefined;
  return pageMetadata({ title: profile.display_name, description, path: `/${profile.handle}`, lang, robots: { index: false, follow: false } });
}

// No loading.tsx in this folder: notFound() must answer 404 before streaming starts.
const noticeSchema = z.enum(["sent", "saved"]);

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ vouch?: string | string[]; tab?: string | string[]; all?: string | string[] }>;
}) {
  const handle = normaliseHandle((await params).handle);
  if (!handle) notFound();
  const profile = await getPublicProfile(handle);
  if (!profile) notFound();
  const sp = await searchParams;
  const notice = noticeSchema.safeParse(sp.vouch).data;
  const tab = parseTab(sp.tab);
  const all = parseAll(sp.all);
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
  let account: ReactNode = null;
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
        account = <AccountPanel ctx={ctx} pathname={`/${profile.handle}`} lang={lang} />;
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
  let ring: RingState = "none";
  if (!pageRows.ok) {
    sections = <p role="alert">{t("error.generic", lang)}</p>;
  } else {
    if (!prefetch) {
      ring = await resolveProfileRing({
        rows: pageRows.rows,
        now: new Date().toISOString(),
        pageId: profile.id,
        viewerId,
        managedIds: viewer.kind === "onboarded" ? viewer.managedIds : [],
      });
    }
    const groups = groupRows(pageRows.rows);
    const ids = new Set<string>();
    for (const r of [...groups.top8, ...groups.received, ...groups.content.filter((c) => c.content_type === "story")]) {
      if (r.author_profile_id) ids.add(r.author_profile_id);
      if (r.subject_profile_id) ids.add(r.subject_profile_id);
    }
    const profiles = ids.size ? await getCardProfiles([...ids]) : new Map<string, CardProfile>();
    const media = await signPageMedia(pageRows.rows);
    sections = prefetch ? null : (
      <ProfileSections
        tab={tab}
        all={all}
        tabHref={(k, more) => `/${profile.handle}?tab=${k}${more ? "&all=1" : ""}`}
        groups={groups}
        profiles={profiles}
        media={media}
        now={new Date().toISOString()}
        lang={lang}
        pageType={profile.type}
        about={{ bio: profile.bio, whatIDo: profile.what_i_do ?? [] }}
        owner={viewerId === profile.id ? { pageType: profile.type } : null}
      />
    );
  }

  // The client is created during render; the callback never touches cookies() or headers().
  const rec = shouldRecordView({ viewer, pageProfileId: profile.id, prefetch });
  if (rec) {
    const supabase = await createClient();
    after(() => recordView(supabase, rec.viewerId, profile.id));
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
      ring={ring}
      account={account}
    >
      {notice && <p role="status">{t(`vouch.notice.${notice}`, lang)}</p>}
      {sections}
    </PublicProfile>
  );
}
