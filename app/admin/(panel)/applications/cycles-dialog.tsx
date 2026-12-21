"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, CalendarRange, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { archiveCycle, createCycle, renameCycle, setActiveCycle } from "../../_actions/applications";

export type CycleRow = { id: string; name: string; active: boolean; activeApplications: number };

export function CyclesDialog({ cycles }: { cycles: CycleRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [archiving, setArchiving] = useState<CycleRow | null>(null);

  const exec = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string, after?: () => void) =>
    start(async () => {
      try {
        const r = await fn();
        if (r.ok) {
          toast.success(msg);
          after?.();
          router.refresh();
        } else toast.error(r.error ?? "Erro");
      } catch {
        toast.error("Erro de ligação. Tenta novamente.");
      }
    });

  return (
    <>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <CalendarRange /> Ciclos
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ciclos de recrutamento</DialogTitle>
            <DialogDescription>
              Novas candidaturas entram no ciclo ativo. No fim de um ciclo, arquiva-o por inteiro.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            {cycles.length === 0 && <p className="text-sm text-muted-foreground">Ainda não existem ciclos.</p>}
            {cycles.map((c) => (
              <div key={c.id} className="flex items-center gap-2 rounded-lg border p-2">
                <Input
                  defaultValue={c.name}
                  className="h-8"
                  aria-label="Nome do ciclo"
                  onBlur={(e) => {
                    const v = e.target.value.trim();
                    if (v && v !== c.name) exec(() => renameCycle({ cycleId: c.id, name: v }), "Ciclo renomeado");
                  }}
                />
                {c.active ? (
                  <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">Ativo</Badge>
                ) : (
                  <Button size="xs" variant="outline" disabled={pending} onClick={() => exec(() => setActiveCycle({ cycleId: c.id }), "Ciclo ativado")}>
                    <Check /> Ativar
                  </Button>
                )}
                <Button
                  size="icon-xs"
                  variant="ghost"
                  disabled={pending || c.activeApplications === 0}
                  title={`Arquivar ${c.activeApplications} candidaturas ativas`}
                  aria-label="Arquivar ciclo"
                  onClick={() => setArchiving(c)}
                >
                  <Archive />
                </Button>
              </div>
            ))}
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              exec(() => createCycle({ name, active: cycles.length === 0 || !cycles.some((c) => c.active) }), "Ciclo criado", () => setName(""));
            }}
          >
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Novo ciclo, ex.: 2027/28" />
            <Button type="submit" disabled={pending || !name.trim()}>
              <Plus /> Criar
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!archiving} onOpenChange={(o) => !o && setArchiving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arquivar o ciclo {archiving?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              {archiving?.activeApplications} candidaturas ativas vão para o Arquivo. Podes restaurá-las depois, uma a uma ou em massa.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => archiving && exec(() => archiveCycle({ cycleId: archiving.id }), "Ciclo arquivado")}
            >
              Arquivar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
