import type { Metadata } from "next";
import { headers } from "next/headers";
import { getActingContext } from "@/features/acting-as/helper";
import { flags } from "@/config/flags";
import { signRowMedia } from "@/features/content/storage";
import { getOnboardingInfo } from "@/features/onboarding/queries";
import { normaliseHandle } from "@/features/profiles/handle";
import { getPublicProfile } from "@/features/profiles/queries";
import { isPrefetchRequest } from "@/features/search/decision";
import { getStoryViewerData } from "@/features/stories/queries";
import { NotAvailable, StoryViewer } from "@/features/stories/viewer";
import { getInterfaceLanguage } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pavio", robots: { index: false, follow: false } };

// Every failure returns <NotAvailable>: one markup, one status (200), so no case can be told apart.
export default async function StoriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  if (isPrefetchRequest(await headers())) return <main />;
  const lang = await getInterfaceLanguage();
  if (!flags.stories) return <NotAvailable lang={lang} />;
  const handle = normaliseHandle((await params).handle);
  const { id } = await searchParams;
  const profile = handle ? await getPublicProfile(handle).catch(() => null) : null;
  if (!profile || Array.isArray(id)) return <NotAvailable lang={lang} />;
  const info = await getOnboardingInfo();
  const ctx = info.userId && info.state === "onboarded" ? await getActingContext() : null;
  const now = new Date().toISOString();
  const data = await getStoryViewerData(profile.id, ctx?.acting.profileId ?? null, id ?? null, now, false);
  if (!data.ok) return <NotAvailable lang={lang} />;
  const media = await signRowMedia(await createClient(), [data.current.row]); // only the shown story
  return (
    <StoryViewer
      owner={{ handle: profile.handle, displayName: profile.display_name, dotColour: profile.dot_colour }}
      item={data.current}
      imageUrl={media.get(data.current.row.item_id) ?? null}
      now={now}
      lang={lang}
      isOwner={ctx?.acting.profileId === profile.id}
    />
  );
}
