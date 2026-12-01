"use client";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";
import { createCircle } from "./actions";

export function CreateCircleForm({ lang }: { lang: Lang }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const fieldError = error && (error.field === "privateName" || !error.field) ? error.message : null;
  return (
    <form
      ref={form}
      className="flex flex-col gap-3"
      action={(data) =>
        start(async () => {
          setError(null);
          const r = await createCircle({ name: String(data.get("name") ?? "") });
          if (r.ok) form.current?.reset();
          else setError(r);
        })
      }
    >
      <Label htmlFor="circle-name">{t("circles.nameLabel", lang)}</Label>
      <Input
        id="circle-name"
        name="name"
        required
        maxLength={50}
        autoComplete="off"
        enterKeyHint="done"
        aria-invalid={!!fieldError}
        aria-describedby="circle-name-error"
      />
      <p id="circle-name-error" role="status" className="min-h-5 text-sm text-destructive">
        {fieldError}
      </p>
      <Button type="submit" disabled={pending}>
        {t("circles.create", lang)}
      </Button>
    </form>
  );
}
