"use server";

import { z } from "zod";
import { importCsv } from "@/lib/inventory/ops-import";
import { exportInventoryCsv } from "@/lib/inventory/queries";
import { inventoryAction } from "../_lib/guard";

/**
 * Importar CSV (só inventory:admin). `commit: false` só valida e devolve o
 * relatório por linha; com `commit: true` escreve tudo (ou nada, se houver erros).
 * Importar duas vezes o mesmo ficheiro SOMA as quantidades duas vezes.
 */
export async function importInventoryCsv(input: { csv: string; commit: boolean }) {
  return inventoryAction("inventory:admin", async ({ actor, log }) => {
    const v = z.object({ csv: z.string().min(1, "O CSV está vazio.").max(5_000_000), commit: z.boolean() }).parse(input);
    const report = await importCsv(actor, v.csv, { commit: v.commit });
    const c = report.counts;
    if (report.committed && c) log({ action: "import.csv", label: `${report.rows.length} linhas`, details: `${c.items} artigos novos · ${c.stocks} lotes novos · ${c.stockUpdates} lotes atualizados · ${c.assets} unidades · ${c.reservations} reservas` });
    return { report };
  });
}

/** Todo o inventário como CSV (reimportável). Está na página de importar, só para admins. */
export async function exportInventory() {
  return inventoryAction("inventory:admin", async () => ({ csv: await exportInventoryCsv(), filename: `inventario-${new Date().toISOString().slice(0, 10)}.csv` }), { mutates: false });
}
