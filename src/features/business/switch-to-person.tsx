"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { switchActingProfile } from "@/features/acting-as/actions";

export function SwitchToPersonButton({ personId, label }: { personId: string; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <>
      <Button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await switchActingProfile(personId);
            if (r.ok) router.refresh();
            else setError(r.message);
          })
        }
      >
        {label}
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </>
  );
}
