"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock, Pencil, Tag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deleteItem } from "../../_actions/catalog";
import { ConfirmDialog } from "../confirm";
import { GateLink, useInventory } from "../inventory-context";
import { useRun } from "../use-run";
import { ReceiveButton } from "../stock/receive-sheet";

/** Ações do artigo: receber stock, editar, etiqueta e apagar (só admin). */
export function ItemToolbar({ item, canEditItem }: { item: { id: number; name: string; unit: string; kind: "consumable" | "tool" | "hazmat" | "flight_hw" }; canEditItem: boolean }) {
  const router = useRouter();
  const { can, offers } = useInventory();
  const { run, pending, dialog } = useRun();
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <ReceiveButton item={{ id: item.id, name: item.name, unit: item.unit, kind: item.kind }} />
        {offers("inventory:edit") &&
          (canEditItem || !can("inventory:edit") ? (
            <Button asChild variant="outline" className="h-11 gap-2">
              <GateLink permission="inventory:edit" href={`/inventory/items/${item.id}/edit`}>
                <Pencil /> Editar
              </GateLink>
            </Button>
          ) : (
            <Button variant="outline" className="h-11 gap-2" disabled title="Só o dono (projeto/departamento) ou um admin pode editar este item.">
              <Lock /> Editar
            </Button>
          ))}
        {can("inventory:edit") && (
          <Button asChild variant="outline" className="h-11 gap-2">
            <Link href={`/inventory/print?codes=I${item.id}`}>
              <Tag /> Etiqueta
            </Link>
          </Button>
        )}
        {can("inventory:admin") && (
          <Button variant="destructive" className="h-11 gap-2" disabled={pending} onClick={() => setConfirm(true)}>
            <Trash2 /> Apagar
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Apagar «${item.name}»?`}
        description="Apaga também o stock, unidades, reservas e histórico deste item. Isto não se pode desfazer."
        confirmLabel="Apagar"
        destructive
        onConfirm={() => {
          setConfirm(false);
          run(() => deleteItem({ itemId: item.id }), { success: "Item apagado.", onOk: () => router.push("/inventory/items") });
        }}
      />
      {dialog}
    </>
  );
}
