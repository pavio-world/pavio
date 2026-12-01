"use client";
import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";
import { updatePerson } from "./actions";

type Initial = { displayName: string; bio: string; tags: string };

export function PersonEditForm({ lang, initial }: { lang: Lang; initial: Initial }) {
  const [state, formAction, pending] = useActionState(updatePerson, null);
  const err = state?.fieldErrors;
  const v = (f: keyof Initial) => state?.values?.[f] ?? initial[f];
  const hint = (id: string, message?: string) =>
    message && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{message}</p>;
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">{t("onboarding.displayNameLabel", lang)}</Label>
        <Input id="displayName" name="displayName" required maxLength={80} defaultValue={v("displayName")} aria-invalid={!!err?.displayName} aria-describedby={err?.displayName ? "displayName-error" : undefined} />
        {hint("displayName", err?.displayName)}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="bio">{t("business.bioLabel", lang)}</Label>
        <textarea id="bio" name="bio" rows={4} maxLength={1000} defaultValue={v("bio")} aria-invalid={!!err?.bio} aria-describedby={err?.bio ? "bio-error" : undefined} className="rounded-lg border bg-transparent px-3 py-2 text-base focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none" />
        {hint("bio", err?.bio)}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="tags">{t("edit.tagsLabel", lang)}</Label>
        <Input id="tags" name="tags" autoCapitalize="none" defaultValue={v("tags")} aria-invalid={!!err?.tags} aria-describedby={err?.tags ? "tags-error" : "tags-help"} />
        <p id="tags-help" className="text-sm text-muted-foreground">{t("edit.tagsHelp", lang)}</p>
        {hint("tags", err?.tags)}
      </div>
      {state?.saved && (
        <div role="status" className="flex flex-col gap-1 text-sm">
          <p>{t("edit.saved", lang)}</p>
          <p className="font-medium">{state.values?.displayName}</p>
          {state.values?.bio && <p>{state.values.bio}</p>}
          {state.values?.tags && <p>{state.values.tags}</p>}
          <Link href={`/${state.saved.handle}`} className="underline">{t("edit.viewPage", lang)}</Link>
        </div>
      )}
      {state?.formError && <p role="alert" className="text-sm text-destructive">{state.formError}</p>}
      <Button type="submit" disabled={pending}>{t("common.save", lang)}</Button>
    </form>
  );
}
