"use client";

import { AlertTriangle, CheckCircle2, Clock, Loader2, RotateCcw, X, XCircle } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cancelLabel, printerStatus, retryLabels, type PrinterStatus } from "../../_actions/labels";
import { useRun } from "../part-b/use-run";

const STATUS = {
  queued: { label: "Na fila", Icon: Clock, className: "text-muted-foreground" },
  printing: { label: "A imprimir", Icon: Loader2, className: "text-primary [&]:animate-spin" },
  done: { label: "Impressa", Icon: CheckCircle2, className: "text-emerald-600 dark:text-emerald-400" },
  failed: { label: "Falhou", Icon: XCircle, className: "text-destructive" },
  cancelled: { label: "Cancelada", Icon: X, className: "text-muted-foreground" },
} as const;

/** Enquanto houver etiquetas por sair, vai atualizando. `refreshKey` muda quando se pede uma impressão. */
export function RoomPrinter({ initial, canWrite, refreshKey }: { initial: PrinterStatus; canWrite: boolean; refreshKey: number }) {
  const [s, setS] = useState(initial);
  const { run, pending } = useRun();
  const waiting = s.jobs.some((j) => j.status === "queued" || j.status === "printing");
  const failed = s.jobs.filter((j) => j.status === "failed");
  const alive = useRef(true);

  const load = useCallback(async () => {
    const r = await printerStatus().catch(() => null);
    if (alive.current && r?.ok) setS(r);
  }, []);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (refreshKey === 0) return;
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [refreshKey, load]);
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => {
      if (!document.hidden) void load();
    }, 4000);
    return () => clearInterval(id);
  }, [waiting, load]);

  async function retry(ids: number[]) {
    const r = await run(() => retryLabels({ ids }));
    if (r.ok) toast.success(ids.length === 1 ? "Voltou à fila." : "Voltaram à fila.");
    void load();
  }

  return (
    <section className="surface space-y-3 p-4" aria-label="Máquina da sala">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">Máquina da sala</h2>
          <p className="text-xs text-muted-foreground">
            {s.printer ? [s.printer.model || "Máquina de etiquetas", s.printer.tapeMm > 0 && `fita de ${s.printer.tapeMm} mm da última vez que foi usada`].filter(Boolean).join(" · ") : "O PC da sala ainda não se ligou ao site."}
          </p>
        </div>
        {canWrite && failed.length > 1 && (
          <Button type="button" size="sm" variant="outline" className="h-10" disabled={pending} onClick={() => retry(failed.map((j) => j.id))}>
            <RotateCcw /> Tentar todas de novo
          </Button>
        )}
      </div>
      {s.stuck && (
        <p className="flex gap-2 rounded-xl bg-amber-500/10 p-3 text-sm" role="status">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
          O PC da sala não está a responder. As etiquetas ficam na fila e saem quando ele voltar.
        </p>
      )}
      {s.jobs.length === 0 ? (
        <p className="text-sm text-muted-foreground">Ainda não se imprimiu nada por aqui.</p>
      ) : (
        <ul className="divide-y" aria-live="polite">
          {s.jobs.map((j) => {
            const { label, Icon, className } = STATUS[j.status];
            return (
              <li key={j.id} className="flex items-center gap-3 py-2 text-sm">
                <Icon className={`size-4 shrink-0 ${className}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{j.name}</p>
                  <p className={`text-xs ${j.status === "failed" ? "text-destructive" : "text-muted-foreground"}`}>
                    {label}
                    {j.error && `: ${j.error}`}
                    {j.userName && <span className="text-muted-foreground"> · {j.userName}</span>}
                  </p>
                </div>
                {canWrite && j.status === "failed" && (
                  <Button type="button" size="sm" variant="outline" className="h-10 shrink-0" disabled={pending} onClick={() => retry([j.id])}>
                    <RotateCcw /> <span className="max-sm:sr-only">Tentar de novo</span>
                  </Button>
                )}
                {canWrite && (j.status === "queued" || j.status === "failed") && (
                  <Button type="button" size="sm" variant="ghost" className="h-10 shrink-0" disabled={pending} onClick={async () => { await run(() => cancelLabel({ id: j.id }), { success: j.status === "failed" ? undefined : "Etiqueta cancelada." }); void load(); }}>
                    {j.status === "failed" ? "Ignorar" : "Cancelar"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
