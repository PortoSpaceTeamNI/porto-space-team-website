import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { revalidateTag, unstable_cache as cache, updateTag } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { claimPrintJobs, finishPrintJobs, requeueInterrupted, type AgentJob } from "./ops-print";

/**
 * Programa de impressão do PC da sala (`tools/print-agent`). O Vercel não chega à
 * máquina por USB, por isso é o PC que pergunta ao site se há etiquetas na fila.
 *
 * Ele pergunta de poucos em poucos segundos, o dia todo: a resposta "não há nada"
 * sai da cache (`gate`) sem tocar na base de dados, para o Neon poder adormecer.
 * Quem mexe na fila ou na chave chama `bustPrintGate()`.
 */
const KEY = "inventory_print_agent";
const STATE = "inventory_printer_state";
const TAG = "inventory-print";
/** Segundos entre perguntas do programa. */
const POLL_SECONDS = 10;

type KeyRow = { hash: string; prefix: string; createdAt: string };
export type PrinterState = { seenAt: string; model: string; tapeMm: number; error: string };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

async function read<T>(key: string): Promise<T | null> {
  const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, key)).limit(1);
  return (row?.value as T | undefined) ?? null;
}
async function write(key: string, value: KeyRow | PrinterState) {
  await db.insert(schema.siteSetting).values({ key, value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
}

const gate = cache(
  async () => {
    const [k, [{ n }]] = await Promise.all([
      read<KeyRow>(KEY),
      db.select({ n: sql<number>`count(*)::int` }).from(schema.invPrintJob).where(eq(schema.invPrintJob.status, "queued")),
    ]);
    return { hash: k?.hash ?? null, queued: n > 0 };
  },
  ["inventory-print-gate"],
  { tags: [TAG], revalidate: 3600 },
);

export function bustPrintGate() {
  try {
    updateTag(TAG);
  } catch {
    revalidateTag(TAG, { expire: 0 }); // fora de uma server action
  }
}

export async function getPrintKeyInfo(): Promise<{ prefix: string; createdAt: string } | null> {
  const k = await read<KeyRow>(KEY);
  return k ? { prefix: k.prefix, createdAt: k.createdAt } : null;
}
export const getPrinterState = () => read<PrinterState>(STATE);

/** Chave nova (mostrada UMA vez; guarda-se só o hash). A anterior deixa de funcionar. */
export async function createPrintKey(): Promise<string> {
  const key = `pst_print_${randomBytes(32).toString("base64url")}`;
  await write(KEY, { hash: sha(key), prefix: key.slice(0, 14), createdAt: new Date().toISOString() });
  bustPrintGate();
  return key;
}

export async function removePrintKey() {
  await db.delete(schema.siteSetting).where(eq(schema.siteSetting.key, KEY));
  await db.delete(schema.siteSetting).where(eq(schema.siteSetting.key, STATE));
  bustPrintGate();
}

export async function printKeyValid(key: string): Promise<boolean> {
  const { hash } = await gate();
  if (!hash || !key) return false;
  return timingSafeEqual(Buffer.from(sha(key), "hex"), Buffer.from(hash, "hex"));
}

export type AgentReport = {
  started?: boolean;
  results?: { id: number; error: string }[];
  printer?: { model: string; tapeMm: number; error: string };
};

/** Um pedido do programa: guarda o que ele diz e entrega o que há para imprimir. */
export async function syncAgent(r: AgentReport): Promise<{ jobs: AgentJob[]; poll: number }> {
  if (r.printer) await write(STATE, { ...r.printer, seenAt: new Date().toISOString() });
  if (r.results?.length) await finishPrintJobs(r.results);
  if (r.started) await requeueInterrupted();
  // ao arrancar vai sempre ver à base de dados; depois confia na cache
  const jobs = r.started || (await gate()).queued ? await claimPrintJobs() : [];
  if (jobs.length > 0 || r.started) bustPrintGate();
  return { jobs, poll: POLL_SECONDS };
}
