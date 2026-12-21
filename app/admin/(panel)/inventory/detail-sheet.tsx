"use client";

import { Archive, ArchiveRestore, Pencil, QrCode, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { archiveInventoryItems, deleteInventoryItem, lendInventoryItem, returnInventoryLoan } from "../../_actions/inventory";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { useAction } from "../../_components/use-action";
import { eur, fmtDate, isLowStock, isOverdue, ITEM_STATUS_LABEL, ITEM_STATUS_STYLE, type InventoryItemRow, type InventoryLoanRow } from "../../_lib/inventory-shared";

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex justify-between gap-4 border-b py-1.5 text-sm last:border-0">
    <dt className="text-muted-foreground">{k}</dt>
    <dd className="text-right font-medium">{v || "—"}</dd>
  </div>
);

export function DetailSheet({
  item,
  loans,
  department,
  canWrite,
  onClose,
  onEdit,
}: {
  item: InventoryItemRow | null;
  loans: InventoryLoanRow[];
  department: string | null;
  canWrite: boolean;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { run, pending } = useAction();
  const [lend, setLend] = useState(false);
  const [f, setF] = useState({ name: "", email: "", qty: "1", due: "", notes: "" });
  const out = loans.filter((l) => !l.returnedAt).reduce((s, l) => s + l.quantity, 0);
  const available = item ? Math.max(item.quantity - out, 0) : 0;

  return (
    <Sheet open={!!item} onOpenChange={(o) => { if (!o) { onClose(); setLend(false); } }}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        {item && (
          <>
            <SheetHeader>
              <SheetTitle>{item.name}</SheetTitle>
              <SheetDescription className="flex flex-wrap items-center gap-2">
                <span className="font-mono">{item.code}</span>
                <Badge className={`border-0 ${ITEM_STATUS_STYLE[item.status]}`}>{ITEM_STATUS_LABEL[item.status]}</Badge>
                {isLowStock(item) && <Badge className="border-0 bg-amber-500/15 text-amber-700 dark:text-amber-300">Stock baixo</Badge>}
                {item.archivedAt && <Badge variant="outline">Arquivado</Badge>}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-5 px-4 pb-6">
              {item.photoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.photoUrl} alt="" className="max-h-56 w-full rounded-xl border object-cover" />
              )}
              <dl>
                <Row k="Categoria" v={item.category} />
                <Row k="Quantidade" v={`${item.quantity}${item.minQuantity != null ? ` (mín. ${item.minQuantity})` : ""}`} />
                <Row k="Disponível agora" v={available} />
                <Row k="Localização" v={item.location} />
                <Row k="Departamento" v={department} />
                <Row k="Nº de série" v={item.serialNumber} />
                <Row k="Valor unitário" v={eur(item.valueCents)} />
                <Row k="Adquirido em" v={fmtDate(item.acquiredAt)} />
                <Row k="Fornecedor" v={item.supplier} />
              </dl>
              {item.notes && <p className="rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-wrap">{item.notes}</p>}

              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm"><a href={`/admin/inventory/labels?ids=${item.id}&print=1`} target="_blank" rel="noreferrer"><QrCode /> Etiqueta</a></Button>
                {canWrite && (
                  <>
                    <Button variant="outline" size="sm" onClick={onEdit}><Pencil /> Editar</Button>
                    <Button variant="outline" size="sm" disabled={pending} onClick={() => run(() => archiveInventoryItems([item.id], !item.archivedAt), item.archivedAt ? "Restaurado" : "Arquivado", onClose)}>
                      {item.archivedAt ? <ArchiveRestore /> : <Archive />} {item.archivedAt ? "Restaurar" : "Arquivar"}
                    </Button>
                    <ConfirmDialog
                      trigger={<Button variant="outline" size="sm" className="text-destructive"><Trash2 /> Apagar</Button>}
                      title="Apagar item?"
                      description="Apaga também o histórico de empréstimos. Considera arquivar em vez de apagar."
                      confirmLabel="Apagar"
                      destructive
                      onConfirm={() => run(() => deleteInventoryItem(item.id), "Item apagado", onClose)}
                    />
                  </>
                )}
              </div>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Empréstimos</h3>
                  {canWrite && !item.archivedAt && !lend && (
                    <Button size="sm" disabled={available < 1} onClick={() => { setF({ name: "", email: "", qty: "1", due: "", notes: "" }); setLend(true); }}>
                      Emprestar
                    </Button>
                  )}
                </div>
                {lend && (
                  <form
                    className="space-y-3 rounded-xl border p-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(
                        () => lendInventoryItem({ itemId: item.id, borrowerName: f.name, borrowerEmail: f.email, quantity: Number(f.qty) || 0, dueAt: f.due, notes: f.notes }),
                        "Empréstimo registado",
                        () => setLend(false),
                      );
                    }}
                  >
                    <div className="space-y-1.5"><Label>Nome</Label><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></div>
                    <div className="space-y-1.5"><Label>Email (opcional)</Label><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5"><Label>Quantidade (máx. {available})</Label><Input type="number" min={1} max={available} value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></div>
                      <div className="space-y-1.5"><Label>Devolver até</Label><Input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} /></div>
                    </div>
                    <div className="space-y-1.5"><Label>Notas</Label><Input value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></div>
                    <div className="flex justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setLend(false)}>Cancelar</Button>
                      <Button type="submit" size="sm" disabled={pending}>Registar</Button>
                    </div>
                  </form>
                )}
                {loans.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sem empréstimos.</p>
                ) : (
                  <ul className="space-y-2">
                    {loans.map((l) => (
                      <li key={l.id} className="rounded-lg border p-3 text-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-medium">{l.borrowerName} <span className="text-muted-foreground">× {l.quantity}</span></p>
                            {l.borrowerEmail && <p className="truncate text-xs text-muted-foreground">{l.borrowerEmail}</p>}
                            <p className="text-xs text-muted-foreground">
                              {fmtDate(l.loanedAt)}
                              {l.returnedAt ? ` → devolvido ${fmtDate(l.returnedAt)}` : l.dueAt ? ` · prazo ${fmtDate(l.dueAt)}` : ""}
                            </p>
                            {l.notes && <p className="text-xs">{l.notes}</p>}
                          </div>
                          {!l.returnedAt && (
                            <div className="flex shrink-0 flex-col items-end gap-1">
                              {isOverdue(l) && <Badge className="border-0 bg-rose-500/12 text-rose-700 dark:text-rose-300">Em atraso</Badge>}
                              {canWrite && (
                                <Button size="xs" variant="outline" disabled={pending} onClick={() => run(() => returnInventoryLoan(l.id), "Devolvido")}>
                                  <Undo2 /> Devolver
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
