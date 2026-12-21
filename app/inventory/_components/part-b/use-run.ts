"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import type { ActionResult } from "../../_lib/guard";

/**
 * Corre uma server action com estado "a processar", toasts de erro e o fluxo de
 * `conflict` (algo reservado para outros): pergunta e repete com `overrideReserved`.
 * `fn` recebe `override` — passa-o à action como `overrideReserved`.
 */
export function useRun() {
  const [pending, setPending] = useState(false);
  const run = useCallback(async <T extends object>(fn: (override: boolean) => Promise<ActionResult<T>>, opts: { success?: string } = {}): Promise<ActionResult<T>> => {
    setPending(true);
    try {
      let r = await fn(false);
      if (!r.ok && r.conflict && window.confirm(`${r.error}\n\nQueres continuar mesmo assim?`)) r = await fn(true);
      if (r.ok) {
        if (opts.success) toast.success(opts.success);
      } else {
        toast.error(r.error);
      }
      return r;
    } catch {
      toast.error("Não foi possível falar com o servidor. Tenta novamente.");
      return { ok: false, error: "rede" };
    } finally {
      setPending(false);
    }
  }, []);
  return { pending, run };
}
