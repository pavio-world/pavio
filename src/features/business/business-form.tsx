"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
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
  confirmHandleChange = false,
}: {
  lang: Lang;
  action: (prev: BusinessFormState, formData: FormData) => Promise<BusinessFormState>;
  initial?: Initial;
  submitKey: StringKey;
  confirmHandleChange?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  const flagRef = useRef<HTMLInputElement>(null);
  const [asking, setAsking] = useState(false);
  const [dismissed, setDismissed] = useState<unknown>(null);
  // The server also asks for confirmation; open the dialog when it does, and clear the flag after every result.
  useEffect(() => {
    if (flagRef.current) flagRef.current.value = "";
  }, [state]);
  const open = asking || (!!state?.needsConfirm && dismissed !== state);
  const err = state?.fieldErrors;
  const v = (f: keyof Initial) => state?.values?.[f] ?? initial[f] ?? "";
  const hint = (id: string, message?: string) =>
    message && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{message}</p>;
  return (
    <>
    <form
      ref={formRef}
      action={formAction}
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        if (!confirmHandleChange || flagRef.current?.value === "yes") return;
        const typed = new FormData(e.currentTarget).get("handle");
        if (typed !== (initial.handle ?? "")) {
          e.preventDefault();
          setAsking(true);
        }
      }}
    >
      {confirmHandleChange && <input ref={flagRef} type="hidden" name="confirmHandleChange" defaultValue="" />}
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
      {state?.saved && <p role="status" className="text-sm">{t("business.saved", lang)}</p>}
      {state?.formError && <p role="alert" className="text-sm text-destructive">{state.formError}</p>}
      <Button type="submit" disabled={pending}>{t(submitKey, lang)}</Button>
    </form>
    <ConfirmDialog
        open={open}
        title={t("business.handleChange.title", lang)}
        body={t("business.handleChange.body", lang)}
        confirmText={t("business.handleChange.confirm", lang)}
        cancelText={t("business.handleChange.cancel", lang)}
        onCancel={() => {
        setAsking(false);
        setDismissed(state);
      }}
        onConfirm={() => {
          setAsking(false);
          setDismissed(state);
          if (flagRef.current) flagRef.current.value = "yes";
          formRef.current?.requestSubmit();
        }}
      />
    </>
  );
}
