import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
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
  account?: ReactNode; // your own profile only: the account links phones reach from "Me"
  children?: ReactNode;
};

export function PublicProfile({ profile, counts, buttonState, editHref, viewAsHref, lang, relationshipId, vouchState = "none", vouchId = null, ring = "none", account = null, children }: Props) {
  const cta =
    buttonState === "sign_in" ? (
      <Button asChild>
        <Link href={`/sign-in?next=/${profile.handle}`}>
          {t(profile.type === "business" ? "relationship.button.signInFollow" : "relationship.button.signIn", lang)}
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

  const message = `${t("card.message", lang)} (${t("shell.comingLater", lang)})`;
  const actions = (
    <>
      {cta}
      {/* Nobody messages their own page. */}
      {!editHref && (
        <button type="button" disabled title={message} aria-label={message} className="inline-flex min-h-11 items-center gap-2 rounded-pill border border-white/40 px-4 text-sm font-medium text-white/65">
          <Icon name="message" className="size-5" />
          {t("card.message", lang)}
        </button>
      )}
      <VouchButton state={vouchState} handle={profile.handle} vouchId={vouchId} lang={lang} />
      {(editHref || viewAsHref || account) && (
        <details className="md:relative">
          <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-pill bg-white/85 px-4 text-sm font-medium text-[#14124a]">
            {t("nav.more", lang)}
          </summary>
          <div className="absolute inset-x-0 z-20 mt-1 grid max-h-[40dvh] overflow-y-auto rounded-2xl border bg-surface p-1 text-text shadow-lg md:inset-x-auto md:start-0 md:max-h-none md:w-64">
            {editHref && (
              <Link href={editHref} className="flex min-h-11 items-center rounded-xl px-3 text-sm">
                {t(editHref === "/edit" ? "profile.edit" : "profile.editBusiness", lang)}
              </Link>
            )}
            {viewAsHref && (
              <Link href={viewAsHref} className="flex min-h-11 items-center rounded-xl px-3 text-sm">
                {t("viewAs.entry", lang)}
              </Link>
            )}
            {account && <div className="border-t p-1 pt-2 md:hidden">{account}</div>}
          </div>
        </details>
      )}
    </>
  );

  return (
    <main data-bare data-profile className="mx-auto flex w-full max-w-6xl flex-col gap-4 p-3 pt-24 sm:pt-40">
      <ProfileHeader profile={profile} counts={counts} lang={lang} ring={ring} actions={actions} />
      {children}
    </main>
  );
}
