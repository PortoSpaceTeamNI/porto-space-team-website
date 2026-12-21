"use client";

import { Plus, Trash2, Wand2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createMap, deleteMap, ensureDefaultMap } from "../../_actions/maps";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRun } from "../part-b/use-run";

/** Nova planta (admin). */
export function CreateMapDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [w, setW] = useState("600");
  const [h, setH] = useState("400");
  const { pending, run } = useRun();
  const router = useRouter();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = await run(() => createMap({ name, locationId: null, width: Number(w), height: Number(h), shapes: [] }), { success: "Planta criada." });
    if (r.ok) router.push(`/inventory/map/${r.mapId}/edit`);
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11">
          <Plus /> Nova planta
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova planta</DialogTitle>
          <DialogDescription>Tamanho da sala em centímetros (ex.: 600 × 400). Depois desenhas as formas no editor.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="nm-name">Nome</Label>
            <Input id="nm-name" value={name} onChange={(e) => setName(e.target.value)} required className="h-11 text-base md:text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="nm-w">Largura (cm)</Label>
              <Input id="nm-w" type="number" inputMode="numeric" min={50} max={10000} value={w} onChange={(e) => setW(e.target.value)} required className="h-11 text-base md:text-sm" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="nm-h">Profundidade (cm)</Label>
              <Input id="nm-h" type="number" inputMode="numeric" min={50} max={10000} value={h} onChange={(e) => setH(e.target.value)} required className="h-11 text-base md:text-sm" />
            </div>
          </div>
          <DialogFooter className="pb-[env(safe-area-inset-bottom)]">
            <Button type="submit" className="h-11" disabled={pending || !name.trim()}>
              {pending ? "A criar…" : "Criar e editar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Cria a «Sala PST» de origem (admin), se ainda não existir. */
export function EnsureDefaultMapButton() {
  const { pending, run } = useRun();
  const router = useRouter();
  return (
    <Button
      className="h-11"
      disabled={pending}
      onClick={async () => {
        const r = await run(() => ensureDefaultMap(), { success: "Planta «Sala PST» criada." });
        if (r.ok) router.refresh();
      }}
    >
      <Wand2 /> Criar a planta «Sala PST»
    </Button>
  );
}

export function DeleteMapButton({ mapId, name }: { mapId: number; name: string }) {
  const { pending, run } = useRun();
  const router = useRouter();
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" className="h-11">
          <Trash2 /> Apagar planta
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Apagar a planta «{name}»?</AlertDialogTitle>
          <AlertDialogDescription>As formas e as ligações desta planta perdem-se. O stock e os sítios não são afetados.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending}
            onClick={async () => {
              const r = await run(() => deleteMap({ mapId }), { success: "Planta apagada." });
              if (r.ok) router.push("/inventory/map");
            }}
          >
            Apagar
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
