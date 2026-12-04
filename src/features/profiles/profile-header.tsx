import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { InitialsAvatar } from "@/components/initials-avatar";
import { StoryRing } from "@/features/stories/story-ring";
import type { RingState } from "@/features/stories/view-model";
import { avatarUrl } from "@/lib/supabase/public-media-url";
import { t, type Lang } from "@/lib/i18n";
import type { getPublicProfile } from "./queries";

export type HeaderProfile = NonNullable<Awaited<ReturnType<typeof getPublicProfile>>>;
type Props = {
  profile: HeaderProfile;
  counts: { connections: number; followers: number };
  lang: Lang;
  ring?: RingState;
  actions?: ReactNode;
};

// A fragment, so the parent's flex column keeps the same gaps as before the extraction.
export function ProfileHeader({ profile, counts, lang, ring = "none", actions }: Props) {
  const isBusiness = profile.type === "business";
  const details = profile.business_details as { category: string | null } | { category: string | null }[] | null;
  const category = (Array.isArray(details) ? details[0] : details)?.category ?? null;
  const location = [profile.city, profile.country].filter(Boolean).join(", ");
  const stats = [
    ...(isBusiness ? [{ label: t("profile.followers", lang), value: counts.followers }] : []),
    { label: t("profile.connections", lang), value: counts.connections },
  ];

  const avatar = (
    <InitialsAvatar src={avatarUrl(profile.avatar_path)} name={profile.display_name} colour={profile.dot_colour} className="size-20 rounded-3xl border-2 border-white text-2xl sm:size-24 sm:text-3xl" />
  );
  const what = (profile.what_i_do ?? []).join(", ");
  return (
    <section className="relative z-10 rounded-[2rem] p-4 glass-night sm:p-6">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-3 sm:gap-x-6">
        <header className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
          {ring === "none" ? (
            avatar
          ) : (
            <Link href={`/${profile.handle}/stories`} prefetch={false} className="inline-flex min-h-11 min-w-11 rounded-3xl">
              <StoryRing state={ring} name={profile.display_name} lang={lang}>
                {avatar}
              </StoryRing>
            </Link>
          )}
          <div className="min-w-0">
            <h1 className="break-words text-4xl sm:text-5xl">{profile.display_name}</h1>
            <p className="break-words text-white/85">{category || what || `@${profile.handle}`}</p>
            {location && (
              <p className="flex items-center gap-1 text-sm text-white/75">
                <Icon name="pin" className="size-4" />
                {location}
              </p>
            )}
          </div>
        </header>
        <dl className="flex gap-6 border-white/25 text-center sm:border-s sm:ps-6">
          {stats.map((s) => (
            <div key={s.label} className="flex flex-col-reverse">
              <dt className="text-sm text-white/80">{s.label}</dt>
              <dd className="text-2xl font-semibold">{s.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {actions && <div className="relative mt-4 flex flex-wrap items-center gap-2">{actions}</div>}
    </section>
  );
}
