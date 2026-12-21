"use client";

import { FileSpreadsheet, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { importCompanies, type CompanyImportRow } from "../../../_actions/partnerships";
import { useAction } from "../../../_components/use-action";

const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const COLS: Record<keyof CompanyImportRow, string[]> = {
  name: ["nome", "name", "empresa"],
  kind: ["tipo", "kind"],
  sector: ["setor", "sector"],
  website: ["website", "site", "web"],
  contactName: ["contacto", "contact", "pessoa de contacto"],
  contactEmail: ["email", "e-mail"],
  contactPhone: ["telefone", "telemovel", "phone"],
  stage: ["estado", "stage", "fase"],
  ownerEmail: ["responsavel", "responsavel (email)", "owner"],
  value: ["valor", "value"],
  season: ["epoca", "season"],
  notes: ["notas", "notes", "observacoes"],
};
const KEYS = Object.keys(COLS) as (keyof CompanyImportRow)[];
const cell = (v: unknown) => (v instanceof Date ? "" : String(v ?? "").trim());

export function CompanyImportDialog() {
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<CompanyImportRow[]>([]);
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
      const map = Object.fromEntries(KEYS.map((k) => [k, header.findIndex((h) => COLS[k].includes(h))])) as Record<keyof CompanyImportRow, number>;
      if (map.name < 0) {
        toast.error('Não encontrei a coluna "Nome" na primeira linha.');
        return reset();
      }
      const out = data
        .slice(1)
        .map((r) => Object.fromEntries(KEYS.map((k) => [k, map[k] >= 0 ? cell(r[map[k]]) : ""])) as CompanyImportRow)
        .filter((r) => r.name);
      if (!out.length) throw new Error("vazio");
      if (out.length > 500) {
        toast.error("Máximo de 500 linhas por importação. Divide o ficheiro.");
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
      () => importCompanies(rows),
      undefined,
      (r) => {
        const x = r as unknown as { created: number; skipped: number; unknownOwner: number; unknownStage: number };
        toast.success(
          `${x.created} importada${x.created === 1 ? "" : "s"}` +
            (x.skipped ? ` · ${x.skipped} já existia${x.skipped === 1 ? "" : "m"}` : "") +
            (x.unknownOwner ? ` · ${x.unknownOwner} sem responsável reconhecido` : "") +
            (x.unknownStage ? ` · ${x.unknownStage} com estado desconhecido (Prospeção)` : ""),
        );
        setOpen(false);
        reset();
      },
    );
  }

  function template() {
    const csv =
      "Nome,Tipo,Setor,Website,Contacto,Email,Telefone,Estado,Responsável,Valor,Época,Notas\n" +
      "Exemplo Lda,Empresa,Aeroespacial,exemplo.pt,Ana Silva,ana@exemplo.pt,912345678,Contactado,nome@portospaceteam.pt,1500,2026/27,Primeiro contacto por email\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = "modelo-dashboard.csv";
    a.click();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline"><FileSpreadsheet /> Importar Excel</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Importar empresas de um Excel</DialogTitle>
          <DialogDescription>
            Ficheiro .xlsx (máx. 500 linhas) com cabeçalhos na primeira linha: <b>Nome</b> (obrigatório), Tipo, Setor, Website, Contacto, Email, Telefone, Estado, Responsável (email do utilizador), Valor, Época, Notas. Nomes que já existem são ignorados.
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
                <thead className="sticky top-0 bg-muted text-left text-xs">
                  <tr><th className="p-2">Nome</th><th className="p-2">Tipo</th><th className="p-2">Estado</th><th className="p-2">Responsável</th><th className="p-2">Valor</th><th className="p-2">Época</th></tr>
                </thead>
                <tbody>
                  {rows.slice(0, 100).map((r, i) => (
                    <tr key={i} className="border-t"><td className="p-2">{r.name}</td><td className="p-2">{r.kind}</td><td className="p-2">{r.stage}</td><td className="p-2">{r.ownerEmail}</td><td className="p-2">{r.value}</td><td className="p-2">{r.season}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 100 && <p className="text-xs text-muted-foreground">A mostrar as primeiras 100 linhas.</p>}
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={template}>Modelo de colunas (CSV, abre no Excel)</Button>
          <Button type="button" variant="outline" onClick={() => (rows.length ? reset() : setOpen(false))}>{rows.length ? "Trocar ficheiro" : "Cancelar"}</Button>
          <Button type="button" disabled={!rows.length || pending} onClick={submit}>Importar {rows.length || ""}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
