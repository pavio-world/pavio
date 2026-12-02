"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";
import { fill } from "@/lib/i18n/fill";
import { createVouch, deleteVouch, updateVouch, type VouchActionResult } from "./actions";
import { BODY_MAX, countPoints, normaliseBody } from "./schema";

export type VouchFormCircle = { id: string; label: string };
export type VouchFormInitial = { body: string; audience: "public" | "connections" | "circles"; circleIds: string[] };

type Props = {
  circles: VouchFormCircle[];
  initial: VouchFormInitial;
  subjectId: string;
  subjectName: string;
  subjectHandle: string;
  lang: Lang;
  /** Set in edit mode. */
  vouchId?: string;
};

const AUDIENCES = ["public", "connections", "circles"] as const;
const choice = "flex min-h-11 items-center gap-3";

// The route keys this form by a snapshot string, so a reload remounts it with what is stored.
export function VouchForm({ circles, initial, subjectId, subjectName, subjectHandle, lang, vouchId }: Props) {
  const [body, setBody] = useState(initial.body);
  const [audience, setAudience] = useState(initial.audience);
  const [error, setError] = useState<Extract<VouchActionResult, { ok: false }> | null>(null);
  const [pending, start] = useTransition();
  const count = countPoints(normaliseBody(body));
  const edit = !!vouchId;
  const [confirming, setConfirming] = useState(false);
  const router = useRouter();

  return (
    <>
    <form
      className="flex min-w-0 flex-col gap-5"
      action={(fd) =>
        start(async () => {
          setError(null);
          const r = edit ? await updateVouch(fd) : await createVouch(fd);
          if (r && !r.ok) setError(r); // success redirects
        })
      }
    >
      {edit ? <input type="hidden" name="vouchId" value={vouchId} /> : <input type="hidden" name="subjectId" value={subjectId} />}
      <h1 className="font-heading text-2xl break-words">
        {t(edit ? "vouch.form.titleEdit" : "vouch.form.titleNew", lang)} {subjectName}
      </h1>

      <div className="flex flex-col gap-2">
        <Label htmlFor="vouch-body">{t("vouch.form.bodyLabel", lang)}</Label>
        <textarea
          id="vouch-body"
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
          rows={6}
          className="w-full min-w-0 rounded-xl border border-input bg-card p-3 text-base"
        />
        <p className={count > BODY_MAX ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {fill(t("vouch.form.counter", lang), count)}
        </p>
      </div>

      <fieldset className="flex flex-col">
        <legend className="mb-1 font-medium">{t("vouch.form.audienceLegend", lang)}</legend>
        {AUDIENCES.map((a) => (
          <label key={a} className={choice}>
            <input type="radio" name="audience" value={a} checked={audience === a} onChange={() => setAudience(a)} className="size-5" />
            {t(`vouch.form.${a}`, lang)}
          </label>
        ))}
      </fieldset>

      {audience === "circles" &&
        (circles.length === 0 ? (
          <p>
            {t("vouch.form.noCircles", lang)}{" "}
            <Link href="/circles" prefetch={false} className="text-brand-blue dark:text-link-on-dark underline">
              {t("vouch.form.createCircle", lang)}
            </Link>
          </p>
        ) : (
          <div className="flex flex-col">
            {circles.map((c) => (
              <label key={c.id} className={choice}>
                <input type="checkbox" name="circleIds" value={c.id} defaultChecked={initial.circleIds.includes(c.id)} className="size-5" />
                <span className="min-w-0 break-words">{c.label}</span>
              </label>
            ))}
          </div>
        ))}

      <p className="text-sm text-muted-foreground">{t("vouch.form.searchNote", lang)}</p>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
          {error.kind === "exists" && (
            <>
              {" "}
              <Link href={`/${subjectHandle}`} prefetch={false} className="underline">
                {subjectName}
              </Link>
            </>
          )}
        </p>
      )}

      <Button type="submit" disabled={pending} className="self-start">
        {t(edit ? "vouch.form.save" : "vouch.form.send", lang)}
      </Button>
    </form>
    {vouchId && (
      <div className="mt-5">
        <Button type="button" variant="outline" disabled={pending} onClick={() => setConfirming(true)}>
          {t("vouch.form.delete", lang)}
        </Button>
        <ConfirmDialog
          open={confirming}
          title={t("vouch.form.delete", lang)}
          body={t("vouch.form.deleteConfirm", lang)}
          confirmText={t("vouch.form.delete", lang)}
          cancelText={t("common.cancel", lang)}
          onConfirm={() => {
            setConfirming(false);
            start(async () => {
              setError(null);
              const r = await deleteVouch({ vouchId });
              if (r.ok) router.push(`/${subjectHandle}`);
              else setError(r);
            });
          }}
          onCancel={() => setConfirming(false)}
        />
      </div>
    )}
    </>
  );
}
