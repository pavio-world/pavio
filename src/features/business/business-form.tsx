"use client";
import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import type { BusinessFormState } from "./actions";

const DOT_COLOURS = ["terracotta", "cherry", "mustard", "jade", "lagoon", "violet"] as const;
type Initial = Partial<Record<"handle" | "displayName" | "category" | "city" | "bio" | "dotColour", string>>;

// Shared by create and edit: the screen passes its own action and starting values.
export function BusinessForm({
  lang,
  action,
  initial = {},
  submitKey,
}: {
  lang: Lang;
  action: (prev: BusinessFormState, formData: FormData) => Promise<BusinessFormState>;
  initial?: Initial;
  submitKey: StringKey;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const err = state?.fieldErrors;
  const v = (f: keyof Initial) => state?.values?.[f] ?? initial[f] ?? "";
  const hint = (id: string, message?: string) =>
    message && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{message}</p>;
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="handle">{t("onboarding.handleLabel", lang)}</Label>
        <Input id="handle" name="handle" required minLength={3} maxLength={30} pattern="[a-z][a-z0-9_]{2,29}" autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={v("handle")} aria-invalid={!!err?.handle} aria-describedby="handle-hint" />
        <p id="handle-hint" role={err?.handle ? "alert" : undefined} className={err?.handle ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {err?.handle ?? t("onboarding.handleInvalid", lang)}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">{t("business.nameLabel", lang)}</Label>
        <Input id="displayName" name="displayName" required maxLength={80} defaultValue={v("displayName")} aria-invalid={!!err?.displayName} aria-describedby={err?.displayName ? "displayName-error" : undefined} />
        {hint("displayName", err?.displayName)}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="category">{t("business.categoryLabel", lang)}</Label>
        <Input id="category" name="category" maxLength={80} defaultValue={v("category")} aria-invalid={!!err?.category} aria-describedby={err?.category ? "category-error" : undefined} />
        {hint("category", err?.category)}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="city">{t("business.cityLabel", lang)}</Label>
        <Input id="city" name="city" maxLength={80} autoComplete="address-level2" defaultValue={v("city")} aria-invalid={!!err?.city} aria-describedby={err?.city ? "city-error" : undefined} />
        {hint("city", err?.city)}
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="bio">{t("business.bioLabel", lang)}</Label>
        <textarea id="bio" name="bio" rows={4} maxLength={1000} defaultValue={v("bio")} aria-invalid={!!err?.bio} aria-describedby={err?.bio ? "bio-error" : undefined} className="rounded-lg border bg-transparent px-3 py-2 text-base focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none" />
        {hint("bio", err?.bio)}
      </div>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 text-sm font-medium">{t("onboarding.dotColourLabel", lang)}</legend>
        {DOT_COLOURS.map((c) => (
          <Label key={c} className="flex min-h-11 items-center gap-2 rounded-pill border px-3 has-checked:border-primary has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
            <input type="radio" name="dotColour" value={c} defaultChecked={c === (v("dotColour") || "terracotta")} className="sr-only" />
            <span aria-hidden="true" className="size-4 rounded-full" style={{ backgroundColor: `var(--color-dot-${c})` }} />
            {t(`dotColour.${c}` as StringKey, lang)}
          </Label>
        ))}
      </fieldset>
      {state?.formError && <p role="alert" className="text-sm text-destructive">{state.formError}</p>}
      <Button type="submit" disabled={pending}>{t(submitKey, lang)}</Button>
    </form>
  );
}
