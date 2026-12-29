"use server";

import { revalidatePath } from "next/cache";
import { requirePermission } from "@/lib/session";
import { createPrintKey, removePrintKey } from "@/lib/inventory/print-agent";
import { run, type ActionResult } from "../_lib/result";

/** Chave do programa que imprime etiquetas no PC da sala. Não está no MCP: a chave só se vê no painel. */
export async function createPrinterKey(): Promise<ActionResult<{ key: string }>> {
  return run(async () => {
    await requirePermission("inventory:access");
    const key = await createPrintKey();
    revalidatePath("/admin/settings");
    return { key };
  });
}

export async function removePrinterKey(): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("inventory:access");
    await removePrintKey();
    revalidatePath("/admin/settings");
    return {};
  });
}
