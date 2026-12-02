import { InitialsAvatar } from "@/components/initials-avatar";
import { t, type Lang } from "@/lib/i18n";
import type { getPublicProfile } from "./queries";

export type HeaderProfile = NonNullable<Awaited<ReturnType<typeof getPublicProfile>>>;
type Props = {
  profile: HeaderProfile;
  counts: { connections: number; followers: number };
  lang: Lang;
};

// A fragment, so the parent's flex column keeps the same gaps as before the extraction.
export function ProfileHeader({ profile, counts, lang }: Props) {
  const isBusiness = profile.type === "business";
  const details = profile.business_details as { category: string | null } | { category: string | null }[] | null;
  const category = (Array.isArray(details) ? details[0] : details)?.category ?? null;
  const location = [profile.city, profile.country].filter(Boolean).join(", ");
  const stats = [
    ...(isBusiness ? [{ label: t("profile.followers", lang), value: counts.followers }] : []),
    { label: t("profile.connections", lang), value: counts.connections },
  ];

  return (
    <>
      <header className="flex items-center gap-3">
        <InitialsAvatar name={profile.display_name} colour={profile.dot_colour} className="size-16 text-xl" />
        <div className="min-w-0">
          <h1 className="font-heading text-2xl break-words">{profile.display_name}</h1>
          <p className="text-muted-foreground break-all">@{profile.handle}</p>
        </div>
      </header>
      {(category || location) && (
        <p className="text-muted-foreground">{[category, location].filter(Boolean).join(" · ")}</p>
      )}
      <dl className="flex gap-6">
        {stats.map((s) => (
          <div key={s.label}>
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="text-xl font-semibold">{s.value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
