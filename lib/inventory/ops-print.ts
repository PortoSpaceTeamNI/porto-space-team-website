import "server-only";
import { peopleMask } from "./access";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { InvPrintJob } from "@/db/schema";
import { InventoryError } from "./errors";
import type { Actor } from "./ownership";
import { agentLabel, storeLabel, type AgentLabel, type LabelRequest } from "./print-jobs";
import { p, rows } from "./sql";

/**
 * Fila de etiquetas (`inv_print_job`) da máquina da sala. O site põe pedidos na fila;
 * o programa do PC da sala (`tools/print-agent`) vai buscá-los e diz como correu
 * (ver print-agent.ts). Estados: queued → printing → done | failed; cancelled.
 */
const MAX_LABELS = 200;
/** Etiquetas por tira: saem todas de uma vez, para poupar fita. */
const BATCH = 50;

export async function queuePrintJobs(actor: Actor, labels: (LabelRequest & { copies?: number })[]): Promise<number> {
  const values = labels.flatMap((l) => Array.from({ length: l.copies ?? 1 }, () => ({ userId: actor.userId, ...storeLabel(l) })));
  if (values.length === 0 || values.length > MAX_LABELS) throw new InventoryError(`Escolhe entre 1 e ${MAX_LABELS} etiquetas.`);
  await db.insert(schema.invPrintJob).values(values);
  return values.length;
}

/** Só se ainda não estiver a ser impressa. */
export async function cancelPrintJob(id: number): Promise<void> {
  const r = await db
    .update(schema.invPrintJob)
    .set({ status: "cancelled" })
    .where(and(eq(schema.invPrintJob.id, id), inArray(schema.invPrintJob.status, ["queued", "failed"])))
    .returning({ id: schema.invPrintJob.id });
  if (r.length === 0) throw new InventoryError("Já não dá para cancelar: a etiqueta está a ser impressa ou já saiu.");
}

export async function retryPrintJobs(ids: number[]): Promise<number> {
  const r = await db
    .update(schema.invPrintJob)
    .set({ status: "queued", error: "", createdAt: new Date() })
    .where(and(inArray(schema.invPrintJob.id, ids), inArray(schema.invPrintJob.status, ["failed", "cancelled", "done"])))
    .returning({ id: schema.invPrintJob.id });
  if (r.length === 0) throw new InventoryError("Essas etiquetas já estão na fila.");
  return r.length;
}

export type PrintJobRow = InvPrintJob & { userName: string | null };

export async function recentPrintJobs(limit = 12): Promise<PrintJobRow[]> {
  const j = schema.invPrintJob;
  const r = await db
    .select({ j, userName: schema.user.name })
    .from(j)
    .leftJoin(schema.user, eq(schema.user.id, j.userId))
    // primeiro o que ainda está por sair, depois o mais recente
    .orderBy(sql`(${j.status} IN ('queued', 'printing')) DESC`, desc(j.id))
    .limit(limit);
  const mask = await peopleMask();
  return r.map((x) => mask({ ...x.j, userName: x.userName }));
}

export type AgentJob = AgentLabel & { id: number };

/** Entrega ao programa as próximas etiquetas e marca-as "a imprimir" (atómico: nunca saem duas vezes). */
export async function claimPrintJobs(): Promise<AgentJob[]> {
  const r = await rows<{ id: number; code: string; caption: string }>(sql`
    UPDATE inv_print_job SET status = 'printing'
    WHERE id IN (SELECT id FROM inv_print_job WHERE status = 'queued' ORDER BY id LIMIT ${p.int(BATCH)} FOR UPDATE SKIP LOCKED)
    RETURNING id, code, caption`);
  return r.sort((a, b) => a.id - b.id).map((j) => ({ id: j.id, ...agentLabel(j) }));
}

export async function finishPrintJobs(results: { id: number; error: string }[]): Promise<void> {
  const j = schema.invPrintJob;
  const done = results.filter((r) => !r.error).map((r) => r.id);
  const failed = new Map<string, number[]>();
  for (const r of results) if (r.error) failed.set(r.error, [...(failed.get(r.error) ?? []), r.id]);
  const printing = (ids: number[]) => and(inArray(j.id, ids), eq(j.status, "printing"));
  await Promise.all([
    done.length ? db.update(j).set({ status: "done", error: "", printedAt: new Date(), attempts: sql`${j.attempts} + 1` }).where(printing(done)) : null,
    ...[...failed].map(([error, ids]) => db.update(j).set({ status: "failed", error, attempts: sql`${j.attempts} + 1` }).where(printing(ids))),
  ]);
}

/** O programa arrancou: o que tinha ficado a meio volta à fila. */
export async function requeueInterrupted(): Promise<void> {
  await db.update(schema.invPrintJob).set({ status: "queued" }).where(eq(schema.invPrintJob.status, "printing"));
}
