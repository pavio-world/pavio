import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getActingContext } from "@/features/acting-as/helper";
import { getCardProfiles } from "@/features/profiles/card-profiles";
import { signPageMedia } from "@/features/profiles/page-media";
import { ProfileSections } from "@/features/profiles/profile-sections";
import { parseAll, parseTab } from "@/features/profiles/tabs";
import { ProfileHeader } from "@/features/profiles/profile-header";
import { getPublicProfile, getRelationshipCounts } from "@/features/profiles/queries";
import { getMyRelationships } from "@/features/relationships/queries";
import { buildViewerOptions } from "@/features/view-as/options";
import { DisabledRelationshipButton } from "@/features/view-as/disabled-relationship-button";
import { buildCircleFilter } from "@/features/view-as/picker/circle-filter";
import { getPickerCircleData } from "@/features/view-as/picker/picker-data";
import { ViewerPicker } from "@/features/view-as/picker/viewer-picker";
import { previewState } from "@/features/view-as/preview-state";
import { PreviewBanner } from "@/features/view-as/preview-banner";
import { getViewAsRows } from "@/features/view-as/queries";
import { resolveViewer, simulatedViewerId } from "@/features/view-as/resolve-viewer";
import { t } from "@/lib/i18n";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { logDbError } from "@/lib/supabase/errors";

export const metadata: Metadata = { title: "Pavio", robots: { index: false, follow: false } };

export default async function ViewAsPage({
  searchParams,
}: {
  searchParams: Promise<{ viewer?: string | string[]; tab?: string | string[]; all?: string | string[] }>;
}) {
  const [ctx, lang, sp] = await Promise.all([getActingContext(), getInterfaceLanguage(), searchParams]);
  if (!ctx) redirect("/onboarding");
  const { acting } = ctx;

  const leave = (
    <Button asChild variant="outline">
      <Link href={`/${acting.handle}`}>{t("viewAs.banner.leave", lang)}</Link>
    </Button>
  );
  const shell = (children: React.ReactNode) => (
    <main data-profile className="mx-auto flex max-w-2xl flex-col gap-4 p-4">{children}</main>
  );
  const failed = (key: Parameters<typeof t>[0]) =>
    shell(
      <>
        {leave}
        <p role="alert">{t(key, lang)}</p>
      </>,
    );

  let rels: Awaited<ReturnType<typeof getMyRelationships>>;
  try {
    rels = await getMyRelationships(acting.profileId);
  } catch (e) {
    logDbError("view-as.relationships", e as Parameters<typeof logDbError>[1]);
    return failed("error.generic");
  }

  const options = buildViewerOptions(rels, acting.type);
  const { viewer, invalid } = resolveViewer(sp.viewer, options);

  const [result, profile, counts, circleData] = await Promise.all([
    getViewAsRows(acting.profileId, simulatedViewerId(viewer)),
    getPublicProfile(acting.handle),
    getRelationshipCounts(acting.profileId),
    getPickerCircleData(acting.profileId),
  ]);
  if (!profile) return failed("error.generic");

  const rows = result.ok ? result.rows : [];
  const ids = [
    ...new Set(
      rows
        .filter((r) => r.section === "top8" || r.section === "received" || r.content_type === "story")
        .flatMap((r) => [r.author_profile_id, r.subject_profile_id])
        .filter((id): id is string => !!id),
    ),
  ];
  const [profiles, media] = await Promise.all([getCardProfiles(ids), signPageMedia(rows)]);
  const state = previewState(
    result.ok ? { viewer, rows } : { viewer, errorKey: result.messageKey },
  );
  const circles = buildCircleFilter(
    circleData.circles,
    circleData.members,
    options,
    t("circles.allFollowers", lang),
  );

  return shell(
    <>
      <PreviewBanner viewer={viewer} handle={acting.handle} lang={lang} />
      {invalid && <p role="status">{t("viewAs.notice.notEligible", lang)}</p>}
      <ViewerPicker
        options={options}
        circles={circles}
        selectedId={viewer.kind === "stranger" ? null : viewer.profileId}
        lang={lang}
      />
      {state.kind === "error" ? (
        <p role="alert">{t(state.messageKey, lang)}</p>
      ) : (
        <>
          <ProfileHeader profile={profile} counts={counts} lang={lang} />
          <DisabledRelationshipButton pageType={profile.type} lang={lang} />
          <ProfileSections
            tab={parseTab(sp.tab)}
            all={parseAll(sp.all)}
            tabHref={(k, more) =>
              `/view-as?${new URLSearchParams({
                ...(typeof sp.viewer === "string" ? { viewer: sp.viewer } : {}),
                tab: k,
                ...(more ? { all: "1" } : {}),
              })}`
            }
            groups={state.groups}
            profiles={profiles}
            media={media}
            now={new Date().toISOString()}
            lang={lang}
            pageType={profile.type}
            about={{ bio: profile.bio, whatIDo: profile.what_i_do ?? [] }}
            owner={null}
          />
        </>
      )}
    </>,
  );
}
