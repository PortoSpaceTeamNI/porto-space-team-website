"use client";

import { FileSpreadsheet, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { importTeamMembers, type TeamImportRow } from "../../_actions/team";
import { useAction } from "../../_components/use-action";

const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const COLS: Record<keyof TeamImportRow, string[]> = {
  name: ["nome", "name"],
  rolePt: ["cargo", "cargo pt", "funcao", "role pt", "role"],
  roleEn: ["cargo en", "role en", "position"],
  department: ["departamento", "department", "area"],
  year: ["ano", "ano letivo", "year"],
  linkedin: ["linkedin"],
  visible: ["visivel", "visible", "mostrar"],
};
const cell = (v: unknown) => (v instanceof Date ? "" : String(v ?? "").trim());
const truthy = (v: unknown) => !["nao", "não", "no", "false", "0", "n"].includes(norm(v));

export function ImportDialog() {
  const { run, pending } = useAction();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<TeamImportRow[]>([]);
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
      const idx = (k: keyof TeamImportRow) => header.findIndex((h) => COLS[k].includes(h));
      const map = Object.fromEntries((Object.keys(COLS) as (keyof TeamImportRow)[]).map((k) => [k, idx(k)])) as Record<keyof TeamImportRow, number>;
      if (map.name < 0) {
        toast.error('Não encontrei a coluna "Nome" na primeira linha.');
        return reset();
      }
      const out: TeamImportRow[] = data
        .slice(1)
        .map((r) => ({
          name: map.name >= 0 ? cell(r[map.name]) : "",
          rolePt: map.rolePt >= 0 ? cell(r[map.rolePt]) : "",
          roleEn: map.roleEn >= 0 ? cell(r[map.roleEn]) : "",
          department: map.department >= 0 ? cell(r[map.department]) : "",
          year: map.year >= 0 ? cell(r[map.year]) : "",
          linkedin: map.linkedin >= 0 ? cell(r[map.linkedin]) : "",
          visible: map.visible >= 0 && cell(r[map.visible]) !== "" ? truthy(r[map.visible]) : true,
        }))
        .filter((r) => r.name);
      if (!out.length) throw new Error("vazio");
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
      () => importTeamMembers(rows),
      undefined,
      (r) => {
        const x = r as unknown as { created: number; skipped: number; unknownDept: number };
        toast.success(
          `${x.created} membro${x.created === 1 ? "" : "s"} importado${x.created === 1 ? "" : "s"}` +
            (x.skipped ? ` · ${x.skipped} já existia${x.skipped === 1 ? "" : "m"}` : "") +
            (x.unknownDept ? ` · ${x.unknownDept} sem departamento reconhecido` : ""),
        );
        setOpen(false);
        reset();
      },
    );
  }

  function template() {
    const csv = "Nome,Cargo,Cargo EN,Departamento,Ano,LinkedIn,Visível\nAna Silva,Engenheira de aviónica,Avionics engineer,Aviónica,2026/27,https://linkedin.com/in/ana,sim\n";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = "modelo-equipa.csv";
    a.click();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline"><FileSpreadsheet /> Importar Excel</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Importar membros de um Excel</DialogTitle>
          <DialogDescription>
            Ficheiro .xlsx com cabeçalhos na primeira linha: <b>Nome</b> (obrigatório), Cargo, Cargo EN, Departamento, Ano, LinkedIn, Visível (sim/não). Membros com o mesmo nome e ano são ignorados.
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
                <thead className="sticky top-0 bg-muted text-left text-xs"><tr><th className="p-2">Nome</th><th className="p-2">Cargo</th><th className="p-2">Departamento</th><th className="p-2">Ano</th></tr></thead>
                <tbody>{rows.slice(0, 100).map((r, i) => <tr key={i} className="border-t"><td className="p-2">{r.name}</td><td className="p-2">{r.rolePt}</td><td className="p-2">{r.department}</td><td className="p-2">{r.year}</td></tr>)}</tbody>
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
