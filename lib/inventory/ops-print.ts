import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { InvPrintJob } from "@/db/schema";
import type { Actor } from "./ownership";
import { InventoryError } from "./errors";

/**
 * Fila de etiquetas (`inv_print_job`). A impressão física não corre no Vercel:
 * a UI mostra/imprime o SVG no navegador (lib/inventory/labels.ts). A fila fica
 * para um futuro agente local opcional (Brother PT-E550W via USB) que a leia.
 */
export async function queuePrintJobs(
  actor: Actor,
  jobs: { code: string; caption?: string; symbology?: "datamatrix" | "qr" | "code128" }[],
): Promise<InvPrintJob[]> {
  if (jobs.length === 0 || jobs.length > 200) throw new InventoryError("Escolhe entre 1 e 200 etiquetas.");
  return db
    .insert(schema.invPrintJob)
    .values(jobs.map((j) => ({ userId: actor.userId, code: j.code, caption: j.caption ?? "", symbology: j.symbology ?? "qr" })))
    .returning();
}

export async function cancelPrintJob(actor: Actor, id: number): Promise<void> {
  void actor;
  await db.update(schema.invPrintJob).set({ status: "cancelled" }).where(eq(schema.invPrintJob.id, id));
}
