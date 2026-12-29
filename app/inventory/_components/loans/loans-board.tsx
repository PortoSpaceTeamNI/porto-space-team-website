"use client";

import { AlertTriangle, HandHelping, Undo2, User } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { giveBackAsset } from "../../_actions/assets";
import { useInventory } from "../inventory-context";
import { fmtDay } from "../part-b/format";
import { locationOptions } from "../part-b/location-options";
import { Picker } from "../part-b/picker";
import { useRun } from "../part-b/use-run";
import { BorrowDialog } from "./borrow-dialog";

export type LoanRow = { id: number; assetId: number; itemId: number; itemName: string; userId: string | null; userName: string | null; takenAt: string; dueAt: string | null; overdue: boolean; note: string };

/** «Quem tem o quê»: empréstimos abertos agrupados por pessoa. */
export function LoansBoard({ loans, me, canWrite, locations }: { loans: LoanRow[]; me: string; canWrite: boolean; locations: { id: number; parentId: number | null; name: string }[] }) {
  const [mine, setMine] = useState(false);
  const [returning, setReturning] = useState<LoanRow | null>(null);
  const [where, setWhere] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const { pending, run } = useRun();
  const { gate } = useInventory();

  const groups = useMemo(() => {
    const shown = loans.filter((l) => !mine || l.userId === me);
    const m = new Map<string, { key: string; name: string; rows: LoanRow[] }>();
    for (const l of shown) {
      const key = l.userId ?? "?";
      const g = m.get(key) ?? { key, name: l.userName ?? "Pessoa removida", rows: [] };
      g.rows.push(l);
      m.set(key, g);
    }
    // quem tem atrasos primeiro, depois o mais numeroso
    return [...m.values()].sort((a, b) => Number(b.rows.some((r) => r.overdue)) - Number(a.rows.some((r) => r.overdue)) || b.rows.length - a.rows.length || a.name.localeCompare(b.name, "pt"));
  }, [loans, mine, me]);
  const overdue = loans.filter((l) => l.overdue).length;

  async function giveBack() {
    if (!returning) return;
    const r = await run(() => giveBackAsset({ assetId: returning.assetId, locationId: where ? Number(where) : null, note: note || undefined }), { success: `${returning.itemName} devolvido.` });
    if (r.ok) {
      setReturning(null);
      setWhere(null);
      setNote("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          {me && (
            <>
              <Switch id="mine" checked={mine} onCheckedChange={setMine} />
              <Label htmlFor="mine" className="min-h-11 items-center">Só os meus</Label>
            </>
          )}
          {overdue > 0 && (
            <Badge variant="destructive">
              <AlertTriangle /> {overdue} em atraso
            </Badge>
          )}
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <BorrowDialog />
            <Button asChild variant="outline" className="h-11">
              <Link href="/inventory/scan">Ler etiqueta</Link>
            </Button>
          </div>
        )}
      </div>

      {groups.length === 0 ? (
        <Empty className="surface">
          <EmptyHeader>
            <EmptyTitle>{mine ? "Não tens nada emprestado" : "Nada emprestado neste momento"}</EmptyTitle>
            <EmptyDescription>Para levar uma ferramenta, usa «Levar uma unidade» ou lê a etiqueta (A…) da própria unidade.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        groups.map((g) => (
          <section key={g.key} className="surface overflow-hidden" aria-label={`Empréstimos de ${g.name}`}>
            <h2 className="flex items-center gap-2 border-b bg-muted/40 px-4 py-2.5 text-sm font-semibold">
              <User className="size-4 text-primary" /> {g.name} {me !== "" && g.key === me && <Badge variant="secondary">tu</Badge>}
              <span className="ml-auto text-xs font-normal text-muted-foreground">{g.rows.length}</span>
            </h2>
            <ul className="divide-y">
              {g.rows.map((l) => (
                <li key={l.id} className="flex min-h-14 items-center gap-3 px-4 py-2">
                  <Link href={`/inventory/assets/${l.assetId}`} className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{l.itemName}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      <span className="font-mono">A{l.assetId}</span> · desde {fmtDay(l.takenAt)}
                      {l.dueAt && (
                        <span className={l.overdue ? "font-semibold text-destructive" : undefined}>
                          {" "}
                          · {l.overdue ? "em atraso desde" : "devolver até"} {fmtDay(l.dueAt)}
                        </span>
                      )}
                      {l.note ? ` · ${l.note}` : ""}
                    </p>
                  </Link>
                  {l.overdue && <AlertTriangle className="size-4 shrink-0 text-destructive" aria-label="Em atraso" />}
                  {canWrite && (
                    <Button type="button" variant="outline" className="h-11" onClick={() => gate("inventory:write", () => setReturning(l))}>
                      <Undo2 /> Devolver
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <Dialog open={!!returning} onOpenChange={(o) => !o && setReturning(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Devolver {returning?.itemName}</DialogTitle>
            <DialogDescription>Diz onde ficou, se não for o sítio de onde saiu. Qualquer pessoa pode registar a devolução.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="gb-where">Guardado em</Label>
              <Picker id="gb-where" title="Guardado em…" options={locationOptions(locations)} value={where} onChange={setWhere} none="No sítio de onde saiu" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gb-note">Nota (opcional)</Label>
              <Input id="gb-note" value={note} onChange={(e) => setNote(e.target.value)} className="h-11 text-base md:text-sm" />
            </div>
          </div>
          <DialogFooter className="pb-[env(safe-area-inset-bottom)]">
            <Button className="h-11" onClick={giveBack} disabled={pending}>
              <HandHelping /> {pending ? "A registar…" : "Confirmar devolução"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
