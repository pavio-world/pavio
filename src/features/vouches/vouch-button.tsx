import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t, type Lang } from "@/lib/i18n";
import type { VouchState } from "./button-state";

type Props = { state: VouchState; handle: string; vouchId: string | null; lang: Lang };

export function VouchButton({ state, handle, vouchId, lang }: Props) {
  if (state === "none") return null;
  // An edit state without an id cannot build its link, so it renders nothing.
  if (state === "edit" && !vouchId) return null;
  const [href, key] =
    state === "sign_in"
      ? [`/sign-in?next=/${handle}`, "vouch.button.signIn"]
      : state === "vouch"
        ? [`/vouches/new?to=${encodeURIComponent(handle)}`, "vouch.button.vouch"]
        : [`/vouches/${vouchId}/edit`, "vouch.button.edit"];
  return (
    <Button asChild variant="outline" className="h-11 text-text">
      <Link href={href} prefetch={false}>
        {t(key as "vouch.button.vouch", lang)}
      </Link>
    </Button>
  );
}
