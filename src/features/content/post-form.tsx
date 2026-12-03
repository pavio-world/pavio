"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t, type Lang } from "@/lib/i18n";
import { createPost, deletePost, updatePost } from "./actions";
import { UploadForm } from "./upload-form";

type Props = { lang: Lang; post?: { id: string; title: string; body: string } };

// No audience control: a post is always public.
export function PostForm({ lang, post }: Props) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <>
      <UploadForm
        action={post ? updatePost : createPost}
        kind="writing"
        lang={lang}
        fileField="cover"
        fileLabel={t("post.field.cover", lang)}
        submitLabel={t(post ? "post.save" : "post.publish", lang)}
      >
        {post && <input type="hidden" name="id" value={post.id} />}
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-title">{t("post.field.title", lang)}</Label>
          <Input id="post-title" name="title" required maxLength={200} defaultValue={post?.title} className="min-h-11" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="post-body">{t("post.field.body", lang)}</Label>
          <textarea
            id="post-body"
            name="body"
            required
            maxLength={50000}
            rows={12}
            defaultValue={post?.body}
            className="min-h-40 w-full rounded-xl border border-input bg-surface p-3 text-base"
          />
        </div>
        <p className="text-sm text-text-secondary">{t("post.publicNote", lang)}</p>
      </UploadForm>
      {post && (
        <div className="mt-2 flex flex-col gap-2">
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="button" variant="outline" disabled={pending} className="min-h-11 self-start" onClick={() => setConfirming(true)}>
            {t("post.delete", lang)}
          </Button>
          <ConfirmDialog
            open={confirming}
            title={t("post.delete", lang)}
            body={t("post.deleteConfirm", lang)}
            confirmText={t("post.delete", lang)}
            cancelText={t("common.cancel", lang)}
            onConfirm={() => {
              setConfirming(false);
              start(async () => {
                setError(null);
                const r = await deletePost({ id: post.id });
                if (r.ok) router.push("/home");
                else setError(r.message);
              });
            }}
            onCancel={() => setConfirming(false)}
          />
        </div>
      )}
    </>
  );
}
