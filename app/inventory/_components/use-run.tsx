"use client";

import { useCallback, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ConfirmDialog } from "./confirm";

type Res = { ok: true } | { ok: false; error: string; conflict?: boolean };

/**
 * Corre uma server action do inventário com toast, refresh e tratamento de conflito:
 * se a action devolver `conflict: true` (ex.: "está reservado para outros") pergunta à
 * pessoa e repete com `override = true`. Mostra o diálogo através de `dialog`.
 *
 *   const { run, pending, dialog } = useRun();
 *   run((override) => take({ stockId, quantity, overrideReserved: override }), { success: "Feito", onOk: close });
 *   return <>… {dialog}</>
 */
export function useRun() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [conflict, setConflict] = useState<{ message: string; retry: () => void } | null>(null);

  const run = useCallback(
    <R extends Res>(fn: (override: boolean) => Promise<R>, opts: { success?: string; onOk?: (r: Extract<R, { ok: true }>) => void } = {}) => {
      const exec = (override: boolean) =>
        start(async () => {
          try {
            const r = await fn(override);
            if (r.ok) {
              if (opts.success) toast.success(opts.success);
              opts.onOk?.(r as Extract<R, { ok: true }>);
              router.refresh();
            } else if (r.conflict && !override) {
              setConflict({ message: r.error, retry: () => exec(true) });
            } else toast.error(r.error);
          } catch {
            toast.error("Sem ligação ao servidor. Tenta novamente.");
          }
        });
      exec(false);
    },
    [router],
  );

  const dialog = (
    <ConfirmDialog
      open={!!conflict}
      onOpenChange={(o) => !o && setConflict(null)}
      title="Isto está reservado"
      description={conflict?.message}
      confirmLabel="Continuar mesmo assim"
      destructive
      onConfirm={() => {
        const c = conflict;
        setConflict(null);
        c?.retry();
      }}
    />
  );

  return { run, pending, dialog };
}
