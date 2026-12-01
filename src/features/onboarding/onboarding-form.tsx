"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { LANGUAGE_NAMES } from "@/components/language-switcher";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang, type StringKey } from "@/lib/i18n";
import { acceptTermsOnly, createProfile, type OnboardingResult } from "./actions";
const DOT_COLOURS = ["terracotta", "cherry", "mustard", "jade", "lagoon", "violet"] as const;
const LANGS: Lang[] = ["en", "sw"];
function TermsCheckbox({ lang, error, checked, onChange }: { lang: Lang; error?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-start gap-3">
        {/* Native checkbox: keeps keyboard, form and screen reader behaviour. */}
        <input
          id="terms"
          name="terms"
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={!!error}
          aria-describedby={error ? "terms-error" : undefined}
          className="mt-1 size-5 shrink-0 cursor-pointer accent-primary"
        />
        <Label htmlFor="terms" className="min-h-11 flex-wrap leading-snug">
          {t("terms.label", lang)}{" "}
          <Link href="/terms" target="_blank" rel="noopener" className="underline">{t("terms.termsLink", lang)}</Link>{" "}
          {t("terms.and", lang)}{" "}
          <Link href="/privacy" target="_blank" rel="noopener" className="underline">{t("terms.privacyLink", lang)}</Link>
        </Label>
      </div>
      {error && <p id="terms-error" role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
function FormError({ state }: { state: OnboardingResult }) {
  return state?.formError ? <p role="alert" className="text-sm text-destructive">{state.formError}</p> : null;
}
export function OnboardingForm({ lang, next }: { lang: Lang; next?: string }) {
  const [state, action, pending] = useActionState(createProfile, null);
  const [ticked, setTicked] = useState(false);
  const err = state?.fieldErrors;
  return (
    <form action={action} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      <div className="flex flex-col gap-2">
        <Label htmlFor="handle">{t("onboarding.handleLabel", lang)}</Label>
        <Input id="handle" name="handle" required minLength={3} maxLength={30} pattern="[a-z][a-z0-9_]{2,29}" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={!!err?.handle} aria-describedby="handle-hint" />
        <p id="handle-hint" role={err?.handle ? "alert" : undefined} className={err?.handle ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {err?.handle ?? t("onboarding.handleInvalid", lang)}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="displayName">{t("onboarding.displayNameLabel", lang)}</Label>
        <Input id="displayName" name="displayName" required maxLength={80} autoComplete="name" aria-invalid={!!err?.displayName} aria-describedby={err?.displayName ? "displayName-error" : undefined} />
        {err?.displayName && <p id="displayName-error" role="alert" className="text-sm text-destructive">{err.displayName}</p>}
      </div>
      {/* key remounts the group when the interface language changes, so the preselection follows it. */}
      <fieldset key={lang} className="flex flex-wrap gap-2">
        <legend className="mb-2 text-sm font-medium">{t("onboarding.languageLabel", lang)}</legend>
        {LANGS.map((l) => (
          <Label key={l} className="flex min-h-11 items-center gap-2 rounded-pill border px-3 has-checked:border-primary has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
            <input type="radio" name="language" value={l} defaultChecked={l === lang} lang={l} className="accent-primary" />
            <span lang={l}>{LANGUAGE_NAMES[l]}</span>
          </Label>
        ))}
      </fieldset>
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-2 text-sm font-medium">{t("onboarding.dotColourLabel", lang)}</legend>
        {DOT_COLOURS.map((c) => (
          <Label key={c} className="flex min-h-11 items-center gap-2 rounded-pill border px-3 has-checked:border-primary has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50">
            <input type="radio" name="dotColour" value={c} defaultChecked={c === "terracotta"} className="sr-only" />
            <span aria-hidden="true" className="size-4 rounded-full" style={{ backgroundColor: `var(--color-dot-${c})` }} />
            {t(`dotColour.${c}` as StringKey, lang)}
          </Label>
        ))}
      </fieldset>
      <TermsCheckbox lang={lang} error={err?.terms} checked={ticked} onChange={setTicked} />
      <FormError state={state} />
      <Button type="submit" disabled={!ticked || pending}>{t("onboarding.create", lang)}</Button>
    </form>
  );
}
export function TermsOnlyForm({ lang, next }: { lang: Lang; next?: string }) {
  const [state, action, pending] = useActionState(acceptTermsOnly, null);
  const [ticked, setTicked] = useState(false);
  return (
    <form action={action} className="flex flex-col gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      <TermsCheckbox lang={lang} error={state?.fieldErrors?.terms} checked={ticked} onChange={setTicked} />
      <FormError state={state} />
      <Button type="submit" disabled={!ticked || pending}>{t("onboarding.continue", lang)}</Button>
    </form>
  );
}
