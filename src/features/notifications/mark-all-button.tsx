"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { t, type Lang } from "@/lib/i18n";
import { markAllRead } from "./actions";

export function MarkAllButton({ hasUnread, lang }: { hasUnread: boolean; lang: Lang }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (!hasUnread) return null;
  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const r = await markAllRead();
            if (!r.ok) setError(r.message);
          })
        }
      >
        {t("notifications.markAll", lang)}
      </Button>
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
