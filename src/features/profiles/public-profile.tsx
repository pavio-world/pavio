import type { ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ButtonState } from "@/features/relationships/button-state";
import { RelationshipButton } from "@/features/relationships/relationship-button";
import { VouchButton } from "@/features/vouches/vouch-button";
import type { VouchState } from "@/features/vouches/button-state";
import type { RingState } from "@/features/stories/view-model";
import { t, type Lang } from "@/lib/i18n";
import { ProfileHeader, type HeaderProfile } from "./profile-header";

type Profile = HeaderProfile;
type Props = {
  profile: Profile;
  counts: { connections: number; followers: number };
  buttonState: ButtonState;
  editHref: string | null;
  viewAsHref: string | null;
  lang: Lang;
  relationshipId: string | null;
  vouchState?: VouchState;
  vouchId?: string | null;
  ring?: RingState;
  children?: ReactNode;
};

export function PublicProfile({ profile, counts, buttonState, editHref, viewAsHref, lang, relationshipId, vouchState = "none", vouchId = null, ring = "none", children }: Props) {
  const cta =
    buttonState === "sign_in" ? (
      <Button asChild>
        <Link href={`/sign-in?next=/${profile.handle}`}>
          {t("relationship.button.signIn", lang)}
        </Link>
      </Button>
    ) : buttonState === "finish_setup" ? (
      <Button asChild>
        <Link href={`/onboarding?next=/${profile.handle}`}>
          {t("relationship.button.finishSetup", lang)}
        </Link>
      </Button>
    ) : buttonState === "none" ? null : (
      <RelationshipButton state={buttonState} pageId={profile.id} relationshipId={relationshipId} lang={lang} />
    );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4">
      <ProfileHeader profile={profile} counts={counts} lang={lang} ring={ring} />
      <div className="flex flex-wrap items-center gap-2">
        {cta}
        <VouchButton state={vouchState} handle={profile.handle} vouchId={vouchId} lang={lang} />
      </div>
      {editHref && (
        <Button asChild variant="link" className="self-start">
          <Link href={editHref}>{t(editHref === "/edit" ? "profile.edit" : "profile.editBusiness", lang)}</Link>
        </Button>
      )}
      {viewAsHref && (
        <Button asChild variant="link" className="h-11 self-start">
          <Link href={viewAsHref}>{t("viewAs.entry", lang)}</Link>
        </Button>
      )}
      {children}
    </main>
  );
}
