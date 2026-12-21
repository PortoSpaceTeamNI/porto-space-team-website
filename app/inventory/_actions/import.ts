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
  return inventoryAction("inventory:admin", async ({ actor }) => {
    const v = z.object({ csv: z.string().min(1, "O CSV está vazio.").max(5_000_000), commit: z.boolean() }).parse(input);
    return { report: await importCsv(actor, v.csv, { commit: v.commit }) };
  });
}

/** Todo o inventário como CSV (reimportável). */
export async function exportInventory() {
  return inventoryAction("inventory:read", async () => ({ csv: await exportInventoryCsv(), filename: `inventario-${new Date().toISOString().slice(0, 10)}.csv` }), { mutates: false });
}
