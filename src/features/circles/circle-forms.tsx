"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";
import { addMember, createCircle, deleteCircle, removeMember, renameCircle, saveLabel } from "./actions";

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

type Result = { ok: true } | { ok: false; message: string; field?: string };

// Runs an action, shows its error in a status line, refreshes on success.
function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<Extract<Result, { ok: false }> | null>(null);
  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      setError(null);
      const r = await fn();
      if (!r.ok) return setError(r);
      if (after) after();
      else router.refresh();
    });
  return { pending, error, run };
}

const Status = ({ id, message }: { id: string; message?: string }) => (
  <p id={id} role="status" className="min-h-5 text-sm text-destructive">{message}</p>
);

export function RenameForm({ id, name, lang }: { id: string; name: string; lang: Lang }) {
  const { pending, error, run } = useRun();
  return (
    <form className="flex flex-col gap-3" action={(d) => run(() => renameCircle({ id, name: String(d.get("name") ?? "") }))}>
      <Label htmlFor="rename">{t("circles.nameLabel", lang)}</Label>
      <Input id="rename" name="name" defaultValue={name} required maxLength={50} autoComplete="off"
        aria-invalid={!!error} aria-describedby="rename-error" />
      <Status id="rename-error" message={error?.message} />
      <Button type="submit" disabled={pending}>{t("circles.rename", lang)}</Button>
    </form>
  );
}

// `initial` is prefillLabel(stored, fallback): it is what the field holds when the switch turns on.
export function LabelForm({ id, show, initial, lang }: { id: string; show: boolean; initial: string; lang: Lang }) {
  const { pending, error, run } = useRun();
  const [on, setOn] = useState(show);
  const [label, setLabel] = useState(initial);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveLabel(on ? { id, show: true, label } : { id, show: false }));
      }}
    >
      <label className="flex min-h-11 items-center gap-3">
        <input type="checkbox" role="switch" checked={on} onChange={(e) => setOn(e.target.checked)} className="size-5" />
        {t("circles.labelSwitch", lang)}
      </label>
      {on && (
        <>
          <Label htmlFor="member-label">{t("circles.labelField", lang)}</Label>
          <Input id="member-label" value={label} onChange={(e) => setLabel(e.target.value)} required maxLength={50}
            autoComplete="off" aria-invalid={!!error} aria-describedby="label-error" />
        </>
      )}
      <Status id="label-error" message={error?.message} />
      <Button type="submit" disabled={pending}>{t("common.save", lang)}</Button>
    </form>
  );
}

export function DeleteCircleButton({ id, lang }: { id: string; lang: Lang }) {
  const { pending, error, run } = useRun();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(true)}>
        {t("circles.delete", lang)}
      </Button>
      <Status id="delete-error" message={error?.message} />
      <ConfirmDialog
        open={open}
        title={t("circles.delete", lang)}
        body={t("circles.confirmDelete", lang)}
        confirmText={t("circles.delete", lang)}
        cancelText={t("common.cancel", lang)}
        onConfirm={() => {
          setOpen(false);
          run(() => deleteCircle({ id }), () => router.push("/circles"));
        }}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}

export function AddMemberForm({ circleId, candidates, lang }: {
  circleId: string; candidates: { id: string; name: string }[]; lang: Lang;
}) {
  const { pending, error, run } = useRun();
  if (candidates.length === 0) return <p className="text-sm text-muted-foreground">{t("circles.noCandidates", lang)}</p>;
  return (
    <form className="flex flex-col gap-3" action={(d) => run(() => addMember({ circleId, profileId: String(d.get("profile") ?? "") }))}>
      <Label htmlFor="add-member">{t("circles.pickPerson", lang)}</Label>
      <select id="add-member" name="profile" required defaultValue="" className="min-h-11 rounded-xl border border-input bg-background px-3 outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <option value="" disabled />
        {candidates.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <Status id="add-error" message={error?.message} />
      <Button type="submit" disabled={pending}>{t("circles.addMember", lang)}</Button>
    </form>
  );
}

export function RemoveMemberButton({ circleId, profileId, lang }: { circleId: string; profileId: string; lang: Lang }) {
  const { pending, run } = useRun();
  return (
    <Button type="button" variant="outline" disabled={pending}
      onClick={() => run(() => removeMember({ circleId, profileId }))}>
      {t("relationship.button.remove", lang)}
    </Button>
  );
}
