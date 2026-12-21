"use client";

import { AlertTriangle, CheckCircle2, Download, FileUp, Upload } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { exportInventory, importInventoryCsv } from "../../_actions/import";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toCsv } from "@/lib/inventory/csv";
import { IMPORT_COLUMNS } from "@/lib/inventory/import-plan";
import type { ImportReport } from "@/lib/inventory/ops-import";
import { cn } from "@/lib/utils";
import { downloadText } from "../part-b/format";
import { useRun } from "../part-b/use-run";

const MAX_BYTES = 4_500_000;

const COUNT_LABELS: Record<string, string> = {
  items: "Artigos novos", categories: "Categorias novas", locations: "Sítios novos", stocks: "Lotes novos", stockUpdates: "Lotes a somar",
  assets: "Unidades novas", reservations: "Reservas", movements: "Movimentos",
};

function templateCsv() {
  const row = (o: Record<string, string>) => IMPORT_COLUMNS.map((c) => o[c] ?? "");
  return toCsv(IMPORT_COLUMNS, [
    row({ name: "Parafuso M3x10", kind: "consumable", category: "Fixadores/Parafusos", unit: "pcs", quantity: "120", location: "Armário azul/Gaveta 1", owner: "equipa" }),
    row({ name: "Berbequim", kind: "tool", category: "Ferramentas", quantity: "1", location: "Bancada esquerda", serial: "BB-001", owner: "INVICTUS" }),
  ]);
}

/** Importar (simulação → confirmar) e exportar o inventário em CSV. */
export function ImportClient() {
  const [csv, setCsv] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [report, setReport] = useState<ImportReport | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const check = useRun();
  const commit = useRun();
  const exporting = useRun();

  async function load(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) return void toast.error("O ficheiro é demasiado grande (máx. 4,5 MB).");
    setCsv(await file.text());
    setFileName(file.name);
    setReport(null);
  }

  async function dryRun() {
    if (!csv) return;
    const r = await check.run(() => importInventoryCsv({ csv, commit: false }));
    if (r.ok) setReport(r.report);
  }
  async function doCommit() {
    if (!csv) return;
    const r = await commit.run(() => importInventoryCsv({ csv, commit: true }), { success: "Importação concluída." });
    if (r.ok) setReport(r.report);
  }
  async function doExport() {
    const r = await exporting.run(() => exportInventory());
    if (r.ok) downloadText(r.filename, r.csv, "text/csv;charset=utf-8");
  }

  const errorRows = report?.rows.filter((r) => r.errors.length > 0) ?? [];
  const done = !!report?.committed;

  return (
    <div className="space-y-6">
      <section className="surface space-y-3 p-4" aria-label="Exportar">
        <h2 className="text-sm font-semibold">Exportar</h2>
        <p className="text-sm text-muted-foreground">Todo o inventário (lotes e unidades) num CSV que podes voltar a importar.</p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" className="h-11" onClick={doExport} disabled={exporting.pending}>
            <Download /> {exporting.pending ? "A preparar…" : "Exportar CSV"}
          </Button>
          <Button type="button" variant="outline" className="h-11" onClick={() => downloadText("modelo-inventario.csv", templateCsv(), "text/csv;charset=utf-8")}>
            <FileUp /> Descarregar modelo
          </Button>
        </div>
      </section>

      <section className="surface space-y-3 p-4" aria-label="Importar">
        <h2 className="text-sm font-semibold">Importar</h2>
        <Alert>
          <AlertTriangle />
          <AlertTitle>Importar duas vezes o mesmo ficheiro soma as quantidades duas vezes</AlertTitle>
          <AlertDescription>
            Cada linha entra como stock <em>a acrescentar</em> ao que já existe (artigos e sítios iguais são reaproveitados). Faz sempre a verificação primeiro: nada é escrito até confirmares, e se houver um erro numa linha não entra nada.
          </AlertDescription>
        </Alert>
        <div
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); void load(e.dataTransfer.files[0]); }}
          className={cn("flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-6 text-center transition-colors", drag && "border-primary bg-primary/5")}
        >
          <Upload className="size-6 text-muted-foreground" aria-hidden />
          <p className="text-sm">{fileName ? <strong>{fileName}</strong> : "Arrasta um ficheiro CSV para aqui"}</p>
          <Button type="button" variant="outline" className="h-11" onClick={() => input.current?.click()}>
            Escolher ficheiro
          </Button>
          <input ref={input} type="file" accept=".csv,text/csv" hidden onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <Button type="button" className="h-11" disabled={!csv || check.pending || done} onClick={dryRun}>
          {check.pending ? "A verificar…" : "Verificar (sem gravar)"}
        </Button>
      </section>

      {report && (
        <section className="surface space-y-4 p-4" aria-label="Relatório" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold">{done ? "Importado" : "Verificação"}</h2>
            {report.valid ? (
              <Badge variant="secondary"><CheckCircle2 /> {report.rows.length} linhas válidas</Badge>
            ) : (
              <Badge variant="destructive"><AlertTriangle /> {errorRows.length} {errorRows.length === 1 ? "linha com erros" : "linhas com erros"}</Badge>
            )}
          </div>

          {report.counts && (
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Object.entries(report.counts).map(([k, v]) => (
                <div key={k} className="rounded-xl border p-3">
                  <dt className="text-xs text-muted-foreground">{COUNT_LABELS[k] ?? k}</dt>
                  <dd className="text-xl font-semibold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          )}

          {errorRows.length > 0 && (
            <div className="space-y-1">
              <h3 className="text-sm font-medium">Erros por linha</h3>
              <ul className="max-h-[40dvh] divide-y overflow-y-auto rounded-xl border" aria-label="Erros">
                {errorRows.slice(0, 200).map((r) => (
                  <li key={r.line} className="px-3 py-2 text-sm">
                    <span className="font-mono text-xs text-muted-foreground">linha {r.line}</span> · <span className="font-medium">{r.name || "(sem nome)"}</span>
                    <ul className="list-disc pl-5 text-destructive">
                      {r.errors.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
              {errorRows.length > 200 && <p className="text-xs text-muted-foreground">A mostrar as primeiras 200.</p>}
            </div>
          )}

          {report.rows.length > 0 && (
            <details className="rounded-xl border">
              <summary className="min-h-11 cursor-pointer px-3 py-2.5 text-sm font-medium">Ver as linhas ({report.rows.length})</summary>
              <div className="max-h-[40dvh] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted text-left text-xs">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Artigo</th>
                      <th className="px-3 py-2">Qtd.</th>
                      <th className="px-3 py-2">Sítio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {report.rows.slice(0, 500).map((r) => (
                      <tr key={r.line} className={r.errors.length ? "bg-destructive/5" : undefined}>
                        <td className="px-3 py-1.5 font-mono text-xs">{r.line}</td>
                        <td className="px-3 py-1.5">{r.name}</td>
                        <td className="px-3 py-1.5 tabular-nums">{r.countState === "uncounted" ? "+++" : `${r.countState === "approx" ? "~" : ""}${r.quantity}`}</td>
                        <td className="px-3 py-1.5">{r.location}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          )}

          {done ? (
            <Button asChild className="h-11">
              <Link href="/inventory/items">Ver artigos</Link>
            </Button>
          ) : (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" className="h-11" disabled={!report.valid || commit.pending}>
                  {commit.pending ? "A importar…" : "Confirmar importação"}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Importar {report.rows.length} linhas?</AlertDialogTitle>
                  <AlertDialogDescription>As quantidades são somadas ao que já existe. Se já importaste este ficheiro, vão ficar a dobrar. Não há «anular».</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={doCommit}>Importar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </section>
      )}
    </div>
  );
}
