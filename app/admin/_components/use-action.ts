"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

type Res = { ok: true } | { ok: false; error: string };

/** Corre uma server action com toast e refresh. `run` devolve true se correu bem. */
export function useAction() {
  const router = useRouter();
  const [pending, start] = useTransition();
  function run<R extends Res>(fn: () => Promise<R>, success?: string, onOk?: (r: Extract<R, { ok: true }>) => void) {
    start(async () => {
      try {
        const r = await fn();
        if (r.ok) {
          if (success) toast.success(success);
          onOk?.(r as Extract<R, { ok: true }>);
          router.refresh();
        } else toast.error(r.error);
      } catch {
        toast.error("Erro de ligação. Tenta novamente.");
      }
    });
  }
  return { run, pending };
}
