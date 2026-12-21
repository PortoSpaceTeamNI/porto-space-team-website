"use client";

import { FileSpreadsheet, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { importInventoryItems, type InventoryImportRow } from "../../_actions/inventory";
import { useAction } from "../../_components/use-action";

const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
type Key = keyof InventoryImportRow;
const COLS: Record<Key, string[]> = {
  name: ["nome", "name", "item"],
  category: ["categoria", "category"],
  quantity: ["quantidade", "qtd", "quantity"],
  location: ["localizacao", "local", "location"],
  status: ["estado", "status"],
  department: ["departamento", "department"],
  serialNumber: ["n serie", "no serie", "n.o serie", "numero de serie", "serie", "serial", "serial number", "n° serie", "nº serie"],
  valueEuros: ["valor", "preco", "value", "price"],
  supplier: ["fornecedor", "supplier"],
  notes: ["notas", "observacoes", "notes"],
};
const cell = (v: unknown) => (v instanceof Date ? "" : String(v ?? "").trim());
function parseNum(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = cell(v).replace(/[€\s]/g, "");
  if (!s) return null;
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function InventoryImportDialog() {
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<InventoryImportRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [parsing, setParsing] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  function reset() {
    setRows([]);
    setFileName("");
    if (input.current) input.current.value = "";
  }

  async function onFile(file: File) {
    setParsing(true);
    try {
      const { readSheet } = await import("read-excel-file/browser");
      const data = (await readSheet(file)) as unknown[][];
      if (data.length < 2) throw new Error("vazio");
      const header = data[0].map(norm);
      const map = Object.fromEntries((Object.keys(COLS) as Key[]).map((k) => [k, header.findIndex((h) => COLS[k].includes(h))])) as Record<Key, number>;
      if (map.name < 0) {
        toast.error('Não encontrei a coluna "Nome" na primeira linha.');
        return reset();
      }
      const get = (r: unknown[], k: Key) => (map[k] >= 0 ? r[map[k]] : "");
      const out: InventoryImportRow[] = data
        .slice(1)
        .map((r) => {
          const q = parseNum(get(r, "quantity"));
          return {
            name: cell(get(r, "name")),
            category: cell(get(r, "category")),
            quantity: q == null ? 1 : Math.floor(q),
            location: cell(get(r, "location")),
            status: cell(get(r, "status")),
            department: cell(get(r, "department")),
            serialNumber: cell(get(r, "serialNumber")),
            valueEuros: parseNum(get(r, "valueEuros")),
            supplier: cell(get(r, "supplier")),
            notes: cell(get(r, "notes")),
          };
        })
        .filter((r) => r.name);
      if (!out.length) throw new Error("vazio");
      if (out.length > 500) {
        toast.error("Máximo de 500 linhas por importação.");
        return reset();
      }
      setRows(out);
      setFileName(file.name);
    } catch {
      toast.error("Não consegui ler o ficheiro. Usa um .xlsx com cabeçalhos na primeira linha.");
      reset();
    } finally {
      setParsing(false);
    }
  }

  function submit() {
    run(
      () => importInventoryItems(rows),
      undefined,
      (r) => {
        const x = r as unknown as { created: number; unknownDept: number; unknownStatus: number };
        toast.success(
          `${x.created} item(ns) importado(s)` +
            (x.unknownDept ? ` · ${x.unknownDept} sem departamento reconhecido` : "") +
            (x.unknownStatus ? ` · ${x.unknownStatus} com estado desconhecido (ficaram Disponível)` : ""),
        );
        setOpen(false);
        reset();
      },
    );
  }

  function template() {
    const csv = "Nome,Categoria,Quantidade,Localização,Estado,Departamento,Nº série,Valor,Fornecedor,Notas\nMultímetro,Eletrónica,2,Armário A2,Disponível,Aviónica,SN123,25.90,Farnell,\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = "modelo-inventario.csv";
    a.click();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline"><FileSpreadsheet /> Importar Excel</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Importar inventário de um Excel</DialogTitle>
          <DialogDescription>
            Ficheiro .xlsx (máx. 500 linhas) com cabeçalhos na primeira linha: <b>Nome</b> (obrigatório), Categoria, Quantidade, Localização, Estado, Departamento, Nº série, Valor, Fornecedor, Notas. Os códigos PST-XXXX são gerados automaticamente.
          </DialogDescription>
        </DialogHeader>
        <input ref={input} type="file" accept=".xlsx" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
        {rows.length === 0 ? (
          <button type="button" onClick={() => input.current?.click()} disabled={parsing} className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-sm text-muted-foreground hover:bg-muted/40">
            <Upload className="size-5" /> {parsing ? "A ler…" : "Escolher ficheiro .xlsx"}
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-sm"><b>{rows.length}</b> linhas em <span className="text-muted-foreground">{fileName}</span></p>
            <div className="max-h-72 overflow-auto rounded-xl border text-sm">
              <table className="w-full">
                <thead className="sticky top-0 bg-muted text-left text-xs"><tr><th className="p-2">Nome</th><th className="p-2">Categoria</th><th className="p-2">Qtd</th><th className="p-2">Local</th><th className="p-2">Estado</th><th className="p-2">Valor</th></tr></thead>
                <tbody>{rows.slice(0, 100).map((r, i) => <tr key={i} className="border-t"><td className="p-2">{r.name}</td><td className="p-2">{r.category}</td><td className="p-2">{r.quantity}</td><td className="p-2">{r.location}</td><td className="p-2">{r.status}</td><td className="p-2">{r.valueEuros ?? ""}</td></tr>)}</tbody>
              </table>
            </div>
            {rows.length > 100 && <p className="text-xs text-muted-foreground">A mostrar as primeiras 100 linhas.</p>}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={template}>Modelo de colunas (CSV)</Button>
          <Button type="button" variant="outline" onClick={() => (rows.length ? reset() : setOpen(false))}>{rows.length ? "Trocar ficheiro" : "Cancelar"}</Button>
          <Button type="button" disabled={!rows.length || pending} onClick={submit}>Importar {rows.length || ""}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
