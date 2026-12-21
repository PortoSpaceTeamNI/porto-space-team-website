"use client";

import { AlertTriangle, Archive, ArchiveRestore, Boxes, Clock, Download, Euro, HandHelping, Plus, Printer, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { archiveInventoryItems, bulkUpdateInventory } from "../../_actions/inventory";
import { EmptyState } from "../../_components/page-header";
import { useAction } from "../../_components/use-action";
import {
  eur, fmtDate, isLowStock, isOverdue, ITEM_STATUSES, ITEM_STATUS_LABEL, ITEM_STATUS_STYLE,
  type InventoryItemRow, type InventoryLoanRow, type ItemStatus,
} from "../../_lib/inventory-shared";
import { DetailSheet } from "./detail-sheet";
import { InventoryImportDialog } from "./import-dialog";
import { ItemDialog, selectCls } from "./item-dialog";

type SortKey = "name" | "code" | "category" | "quantity" | "value" | "recent";

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Boxes; label: string; value: React.ReactNode; tone?: "warn" | "bad" }) {
  return (
    <div className="surface flex items-center gap-3 rounded-xl border p-4">
      <div className={`flex size-10 items-center justify-center rounded-lg ${tone === "bad" ? "bg-rose-500/12 text-rose-600 dark:text-rose-300" : tone === "warn" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-primary/10 text-primary"}`}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-xl font-semibold tabular-nums">{value}</p>
      </div>
    </div>
  );
}

export function InventoryManager({
  items, loans, departments, canWrite, openCode, truncated,
}: {
  items: InventoryItemRow[];
  loans: InventoryLoanRow[];
  departments: { id: string; name: string }[];
  canWrite: boolean;
  openCode: string | null;
  truncated: boolean;
}) {
  const { run, pending } = useAction();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [status, setStatus] = useState("");
  const [dept, setDept] = useState("");
  const [loc, setLoc] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [showArchived, setShowArchived] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [detailId, setDetailId] = useState<string | null>(null);
  const [edit, setEdit] = useState<InventoryItemRow | "new" | null>(null);
  const [bulkCat, setBulkCat] = useState("");
  const [bulkLoc, setBulkLoc] = useState("");

  // Abre o item pedido por ?item=<código> (QR das etiquetas).
  useEffect(() => {
    if (!openCode) return;
    const it = items.find((i) => i.code.toLowerCase() === openCode.toLowerCase());
    if (it) setDetailId(it.id);
    else toast.error(`Item ${openCode} não encontrado.`);
    // só no carregamento
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCode]);

  const deptName = useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments]);
  const categories = useMemo(() => [...new Set(items.map((i) => i.category))].sort((a, b) => a.localeCompare(b, "pt")), [items]);
  const locations = useMemo(() => [...new Set(items.map((i) => i.location).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "pt")), [items]);
  const loansByItem = useMemo(() => {
    const m = new Map<string, InventoryLoanRow[]>();
    for (const l of loans) (m.get(l.itemId) ?? m.set(l.itemId, []).get(l.itemId)!).push(l);
    return m;
  }, [loans]);
  const outOf = (id: string) => (loansByItem.get(id) ?? []).filter((l) => !l.returnedAt).reduce((s, l) => s + l.quantity, 0);

  const stats = useMemo(() => {
    const live = items.filter((i) => !i.archivedAt);
    const ids = new Set(live.map((i) => i.id));
    const open = loans.filter((l) => !l.returnedAt && ids.has(l.itemId));
    return {
      total: live.reduce((s, i) => s + i.quantity, 0),
      value: live.reduce((s, i) => s + (i.valueCents ?? 0) * i.quantity, 0),
      loaned: open.reduce((s, l) => s + l.quantity, 0),
      attention: live.filter((i) => i.status === "damaged" || i.status === "maintenance" || isLowStock(i)).length,
      overdue: open.filter(isOverdue).length,
    };
  }, [items, loans]);

  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    const list = items.filter((i) => {
      if (!showArchived && i.archivedAt) return false;
      if (cat && i.category !== cat) return false;
      if (status && i.status !== status) return false;
      if (dept && i.departmentId !== dept) return false;
      if (loc && i.location !== loc) return false;
      if (!n) return true;
      return [i.name, i.code, i.category, i.location, i.serialNumber, i.supplier].some((x) => x?.toLowerCase().includes(n));
    });
    const cmp: Record<SortKey, (a: InventoryItemRow, b: InventoryItemRow) => number> = {
      name: (a, b) => a.name.localeCompare(b.name, "pt"),
      code: (a, b) => a.code.localeCompare(b.code),
      category: (a, b) => a.category.localeCompare(b.category, "pt") || a.name.localeCompare(b.name, "pt"),
      quantity: (a, b) => b.quantity - a.quantity,
      value: (a, b) => (b.valueCents ?? 0) * b.quantity - (a.valueCents ?? 0) * a.quantity,
      recent: (a, b) => b.createdAt.localeCompare(a.createdAt),
    };
    return list.sort(cmp[sort]);
  }, [items, q, cat, status, dept, loc, sort, showArchived]);

  const visibleIds = filtered.map((i) => i.id);
  const selected = visibleIds.filter((id) => sel.has(id));
  const allSelected = visibleIds.length > 0 && selected.length === visibleIds.length;
  const toggle = (id: string) => setSel((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const detail = items.find((i) => i.id === detailId) ?? null;

  function exportCsv() {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const head = ["Código", "Nome", "Categoria", "Quantidade", "Stock mínimo", "Localização", "Estado", "Departamento", "Nº série", "Valor unitário (€)", "Adquirido em", "Fornecedor", "Notas", "Arquivado"];
    const lines = filtered.map((i) => [
      i.code, i.name, i.category, i.quantity, i.minQuantity ?? "", i.location ?? "", ITEM_STATUS_LABEL[i.status],
      i.departmentId ? (deptName.get(i.departmentId) ?? "") : "", i.serialNumber ?? "",
      i.valueCents != null ? (i.valueCents / 100).toFixed(2).replace(".", ",") : "",
      i.acquiredAt ? i.acquiredAt.slice(0, 10) : "", i.supplier ?? "", i.notes ?? "", i.archivedAt ? "sim" : "",
    ].map(esc).join(";"));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + [head.map(esc).join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" }));
    a.download = `inventario-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  const doBulk = (patch: Parameters<typeof bulkUpdateInventory>[1], msg: string, after?: () => void) =>
    run(() => bulkUpdateInventory(selected, patch), msg, () => { after?.(); });

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat icon={Boxes} label="Itens (unidades)" value={stats.total} />
        <Stat icon={Euro} label="Valor total" value={eur(stats.value)} />
        <Stat icon={HandHelping} label="Emprestados" value={stats.loaned} />
        <Stat icon={AlertTriangle} label="Precisam de atenção" value={stats.attention} tone={stats.attention ? "warn" : undefined} />
        <Stat icon={Clock} label="Empréstimos em atraso" value={stats.overdue} tone={stats.overdue ? "bad" : undefined} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-8" placeholder="Pesquisar nome, código, série…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className={`${selectCls} w-auto`} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoria"><option value="">Categoria</option>{categories.map((c) => <option key={c}>{c}</option>)}</select>
        <select className={`${selectCls} w-auto`} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Estado"><option value="">Estado</option>{ITEM_STATUSES.map((s) => <option key={s} value={s}>{ITEM_STATUS_LABEL[s]}</option>)}</select>
        <select className={`${selectCls} w-auto`} value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Departamento"><option value="">Departamento</option>{departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <select className={`${selectCls} w-auto`} value={loc} onChange={(e) => setLoc(e.target.value)} aria-label="Localização"><option value="">Localização</option>{locations.map((c) => <option key={c}>{c}</option>)}</select>
        <select className={`${selectCls} w-auto`} value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Ordenar">
          <option value="recent">Mais recentes</option><option value="name">Nome</option><option value="code">Código</option><option value="category">Categoria</option><option value="quantity">Quantidade</option><option value="value">Valor total</option>
        </select>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={showArchived} onCheckedChange={(v) => setShowArchived(v === true)} /> Mostrar arquivados</label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{filtered.length} de {items.length} itens{truncated && " (limite de 500 atingido)"}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportCsv} disabled={!filtered.length}><Download /> Exportar</Button>
          {canWrite && (
            <>
              <InventoryImportDialog />
              <Button onClick={() => setEdit("new")}><Plus /> Novo item</Button>
            </>
          )}
        </div>
      </div>

      {selected.length > 0 && (
        <div className="surface flex flex-wrap items-center gap-2 rounded-xl border p-3 text-sm">
          <b>{selected.length} selecionado(s)</b>
          <Button size="sm" variant="outline" asChild>
            <a href={`/admin/inventory/labels?ids=${selected.join(",")}&print=1`} target="_blank" rel="noreferrer"><Printer /> Imprimir etiquetas</a>
          </Button>
          {canWrite && (
            <>
              <select className={`${selectCls} w-auto`} value="" disabled={pending} onChange={(e) => e.target.value && doBulk({ status: e.target.value as ItemStatus }, "Estado atualizado")} aria-label="Alterar estado">
                <option value="">Alterar estado…</option>{ITEM_STATUSES.map((s) => <option key={s} value={s}>{ITEM_STATUS_LABEL[s]}</option>)}
              </select>
              <Input className="h-9 w-40" list="bulk-cats" placeholder="Categoria…" value={bulkCat} onChange={(e) => setBulkCat(e.target.value)} />
              <datalist id="bulk-cats">{categories.map((c) => <option key={c} value={c} />)}</datalist>
              <Button size="sm" variant="outline" disabled={!bulkCat.trim() || pending} onClick={() => doBulk({ category: bulkCat }, "Categoria atualizada", () => setBulkCat(""))}>Aplicar</Button>
              <Input className="h-9 w-40" list="bulk-locs" placeholder="Localização…" value={bulkLoc} onChange={(e) => setBulkLoc(e.target.value)} />
              <datalist id="bulk-locs">{locations.map((c) => <option key={c} value={c} />)}</datalist>
              <Button size="sm" variant="outline" disabled={!bulkLoc.trim() || pending} onClick={() => doBulk({ location: bulkLoc }, "Localização atualizada", () => setBulkLoc(""))}>Aplicar</Button>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => archiveInventoryItems(selected, true), "Arquivados", () => setSel(new Set()))}><Archive /> Arquivar</Button>
              {showArchived && <Button size="sm" variant="outline" disabled={pending} onClick={() => run(() => archiveInventoryItems(selected, false), "Restaurados", () => setSel(new Set()))}><ArchiveRestore /> Restaurar</Button>}
            </>
          )}
          <Button size="sm" variant="ghost" onClick={() => setSel(new Set())}>Limpar</Button>
        </div>
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={Boxes} title={items.length ? "Nenhum item corresponde aos filtros" : "Ainda não há itens"} description={items.length ? undefined : "Cria o primeiro item ou importa um Excel."} />
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th className="w-10 p-3"><Checkbox checked={allSelected} onCheckedChange={() => setSel(allSelected ? new Set() : new Set(visibleIds))} aria-label="Selecionar todos" /></th>
                <th className="p-3">Código</th><th className="p-3">Nome</th><th className="p-3">Categoria</th>
                <th className="p-3 text-right">Qtd</th><th className="p-3">Localização</th><th className="p-3">Estado</th>
                <th className="p-3 text-right">Valor</th><th className="p-3">Adquirido</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((i) => (
                <tr key={i.id} className={`cursor-pointer border-t hover:bg-muted/40 ${i.archivedAt ? "opacity-60" : ""}`} onClick={() => setDetailId(i.id)}>
                  <td className="p-3" onClick={(e) => e.stopPropagation()}><Checkbox checked={sel.has(i.id)} onCheckedChange={() => toggle(i.id)} aria-label={`Selecionar ${i.name}`} /></td>
                  <td className="p-3 font-mono text-xs">{i.code}</td>
                  <td className="p-3 font-medium">{i.name}{i.archivedAt && <Badge variant="outline" className="ml-2">Arquivado</Badge>}</td>
                  <td className="p-3 text-muted-foreground">{i.category}</td>
                  <td className="p-3 text-right tabular-nums">
                    {i.quantity}
                    {outOf(i.id) > 0 && <span className="text-xs text-muted-foreground"> ({outOf(i.id)} fora)</span>}
                    {isLowStock(i) && <AlertTriangle className="ml-1 inline size-3.5 text-amber-600 dark:text-amber-300" aria-label="Stock baixo" />}
                  </td>
                  <td className="p-3 text-muted-foreground">{i.location ?? "—"}</td>
                  <td className="p-3"><Badge className={`border-0 ${ITEM_STATUS_STYLE[i.status]}`}>{ITEM_STATUS_LABEL[i.status]}</Badge></td>
                  <td className="p-3 text-right tabular-nums">{eur(i.valueCents)}</td>
                  <td className="p-3 text-muted-foreground">{fmtDate(i.acquiredAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <DetailSheet
        item={detail}
        loans={detail ? (loansByItem.get(detail.id) ?? []) : []}
        department={detail?.departmentId ? (deptName.get(detail.departmentId) ?? null) : null}
        canWrite={canWrite}
        onClose={() => setDetailId(null)}
        onEdit={() => detail && setEdit(detail)}
      />
      <ItemDialog item={edit === "new" ? null : edit} open={edit !== null} onClose={() => setEdit(null)} categories={categories} locations={locations} departments={departments} />
    </div>
  );
}
