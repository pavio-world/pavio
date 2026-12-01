import Link from "next/link";
import { InitialsAvatar } from "@/components/initials-avatar";
import type { ButtonState } from "@/features/relationships/button-state";
import { RelationshipButton } from "@/features/relationships/relationship-button";
import { t, type Lang } from "@/lib/i18n";
import type { getPublicProfile } from "./queries";

type Profile = NonNullable<Awaited<ReturnType<typeof getPublicProfile>>>;
type Props = {
  profile: Profile;
  counts: { connections: number; followers: number };
  buttonState: ButtonState;
  editHref: string | null;
  lang: Lang;
  relationshipId: string | null;
};

export function PublicProfile({ profile, counts, buttonState, editHref, lang, relationshipId }: Props) {
  const isBusiness = profile.type === "business";
  const details = profile.business_details as { category: string | null } | { category: string | null }[] | null;
  const category = (Array.isArray(details) ? details[0] : details)?.category ?? null;
  const location = [profile.city, profile.country].filter(Boolean).join(", ");
  const stats = [
    ...(isBusiness ? [{ label: t("profile.followers", lang), value: counts.followers }] : []),
    { label: t("profile.connections", lang), value: counts.connections },
  ];
  const cta =
    buttonState === "sign_in" ? (
      <Link className="inline-flex min-h-11 items-center rounded-pill bg-primary px-4 text-primary-foreground" href={`/sign-in?next=/${profile.handle}`}>
        {t("relationship.button.signIn", lang)}
      </Link>
    ) : buttonState === "finish_setup" ? (
      <Link className="inline-flex min-h-11 items-center rounded-pill bg-primary px-4 text-primary-foreground" href={`/onboarding?next=/${profile.handle}`}>
        {t("relationship.button.finishSetup", lang)}
      </Link>
    ) : buttonState === "none" ? null : (
      <RelationshipButton state={buttonState} pageId={profile.id} relationshipId={relationshipId} lang={lang} />
    );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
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
      {profile.bio && <p className="whitespace-pre-line break-words">{profile.bio}</p>}
      {profile.what_i_do.length > 0 && (
        <section aria-labelledby="what-i-do">
          <h2 id="what-i-do" className="mb-2 font-heading text-lg">{t("profile.whatIDo", lang)}</h2>
          <ul className="flex flex-wrap gap-2">
            {profile.what_i_do.map((tag) => (
              <li key={tag} className="rounded-pill border px-3 py-1 break-all">{tag}</li>
            ))}
          </ul>
        </section>
      )}
      <dl className="flex gap-6">
        {stats.map((s) => (
          <div key={s.label}>
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="text-xl font-semibold">{s.value}</dd>
          </div>
        ))}
      </dl>
      {cta}
      {editHref && (
        <Link className="inline-flex min-h-11 items-center underline" href={editHref}>
          {t(editHref === "/edit" ? "profile.edit" : "profile.editBusiness", lang)}
        </Link>
      )}
    </main>
  );
}
