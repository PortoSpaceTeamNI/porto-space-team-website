"use client";

import { HandHelping } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { itemUnits, type SlimAsset } from "../../_actions/browse";
import { borrowAsset } from "../../_actions/assets";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useInventory } from "../inventory-context";
import { ASSET_STATUS_LABEL } from "../part-b/format";
import { ItemSearch } from "../part-b/item-search";
import { useRun } from "../part-b/use-run";

/** Levar uma unidade: procura o artigo, escolhe uma unidade disponível e (opcional) a data de devolução. */
export function BorrowDialog() {
  const [open, setOpen] = useState(false);
  const [item, setItem] = useState<{ id: number; name: string } | null>(null);
  const [assets, setAssets] = useState<SlimAsset[] | null>(null);
  const [due, setDue] = useState("");
  const [loading, setLoading] = useState(false);
  const { pending, run } = useRun();
  const { gate } = useInventory();

  async function pickItem(it: { id: number; name: string }) {
    setItem(it);
    setAssets(null);
    setLoading(true);
    try {
      const r = await itemUnits({ itemId: it.id });
      if (r.ok) setAssets(r.assets);
      else toast.error(r.error);
    } catch {
      toast.error("Não foi possível carregar as unidades.");
    } finally {
      setLoading(false);
    }
  }

  async function borrow(a: SlimAsset) {
    // fim do dia escolhido, hora de Lisboa aproximada com offset UTC do navegador
    const dueAt = due ? new Date(`${due}T23:59:00`).toISOString() : null;
    const r = await run((override) => borrowAsset({ assetId: a.id, dueAt, overrideReserved: override }), { success: `${a.itemName} (A${a.id}) é teu.` });
    if (r.ok) {
      setOpen(false);
      setItem(null);
      setAssets(null);
      setDue("");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? gate("inventory:write", () => setOpen(true)) : setOpen(false))}>
      <DialogTrigger asChild>
        <Button className="h-11">
          <HandHelping /> Levar uma unidade
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Levar uma unidade</DialogTitle>
          <DialogDescription>Ferramentas e hardware de voo. Fica registado em teu nome até devolveres.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {!item ? (
            <ItemSearch onPick={pickItem} autoFocus placeholder="Que ferramenta? (ex.: berbequim, ferro de soldar)" />
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 rounded-xl border bg-muted/40 px-3 py-2 text-sm">
                <span className="font-medium">{item.name}</span>
                <Button type="button" size="sm" variant="ghost" onClick={() => { setItem(null); setAssets(null); }}>
                  Mudar
                </Button>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-due">Devolver até (opcional)</Label>
                <Input id="b-due" type="date" value={due} onChange={(e) => setDue(e.target.value)} className="h-11 text-base md:text-sm" />
              </div>
              {loading && <p className="text-sm text-muted-foreground">A carregar unidades…</p>}
              {assets && assets.length === 0 && <p className="text-sm text-muted-foreground">Este artigo não tem unidades registadas (talvez seja um consumível).</p>}
              <ul className="max-h-[40dvh] space-y-1 overflow-y-auto">
                {assets?.map((a) => (
                  <li key={a.id} className="flex min-h-12 items-center gap-2 rounded-xl border px-3 py-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        <span className="font-mono">A{a.id}</span>
                        {a.serial ? ` · ${a.serial}` : ""}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{a.status === "on_loan" ? `com ${a.loanUserName ?? "alguém"}` : (a.locationPath ?? "sem sítio")}</p>
                    </div>
                    {a.status === "available" ? (
                      <Button type="button" className="h-11" disabled={pending} onClick={() => borrow(a)}>
                        Levar
                      </Button>
                    ) : (
                      <Badge variant="outline">{ASSET_STATUS_LABEL[a.status] ?? a.status}</Badge>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
