"use server";

import { z } from "zod";
import type { InvPrintJob } from "@/db/schema";
import { InventoryError } from "@/lib/inventory/errors";
import { LABEL_BASE_URL, renderCodeLabel, renderLabelSvg } from "@/lib/inventory/labels";
import { cancelPrintJob, queuePrintJobs, recentPrintJobs, retryPrintJobs } from "@/lib/inventory/ops-print";
import { bustPrintGate, getPrinterState, getPrintKeyInfo } from "@/lib/inventory/print-agent";
import { labelName } from "@/lib/inventory/print-jobs";
import { inventoryAction } from "../_lib/guard";
import { id } from "../_lib/schemas";

const tape = z.union([z.literal(12), z.literal(24)]).optional();

/** Etiqueta (SVG em mm) de um código L/I/S/A. A UI mostra-a e imprime pelo navegador. */
export async function renderLabel(input: { kind: "L" | "I" | "S" | "A"; id: number; caption?: string; tape?: 12 | 24 }) {
  return inventoryAction(
    "inventory:read",
    async () => {
      const v = z.object({ kind: z.enum(["L", "I", "S", "A"]), id, caption: z.string().max(80).optional(), tape }).parse(input);
      return renderCodeLabel({ ...v, baseUrl: LABEL_BASE_URL });
    },
    { mutates: false },
  );
}

/** Etiqueta personalizada: qualquer texto, opcionalmente com QR dele. */
export async function renderCustomLabel(input: { title: string; caption?: string; qrText?: string; tape?: 12 | 24 }) {
  return inventoryAction(
    "inventory:read",
    async () => {
      const v = z.object({ title: z.string().max(60), caption: z.string().max(80).optional(), qrText: z.string().max(500).optional(), tape }).parse(input);
      return renderLabelSvg({ title: v.title, caption: v.caption, tape: v.tape, qr: !!v.qrText, qrText: v.qrText ?? "" });
    },
    { mutates: false },
  );
}

const text = (max: number) => z.string().max(max);
const queueSchema = z.object({
  labels: z
    .array(
      z.intersection(
        z.union([z.object({ code: text(20).min(2), caption: text(80).optional() }), z.object({ title: text(60), caption: text(80).optional(), qrText: text(300).optional() })]),
        z.object({ copies: z.number().int().min(1).max(50).optional() }),
      ),
    )
    .min(1)
    .max(200),
});

/** Manda etiquetas para a máquina da sala (ver lib/inventory/print-agent.ts). */
export async function printInRoom(input: z.input<typeof queueSchema>) {
  return inventoryAction(
    "inventory:edit",
    async ({ actor, log }) => {
      const v = queueSchema.parse(input);
      if (!(await getPrintKeyInfo())) throw new InventoryError("A máquina da sala ainda não está ligada ao site.");
      const count = await queuePrintJobs(actor, v.labels);
      bustPrintGate();
      const names = v.labels.map((l) => ("code" in l ? l.code.toUpperCase() : l.title));
      log({ action: "label.print", label: `${count} ${count === 1 ? "etiqueta" : "etiquetas"}`, details: names.join(", ") });
      return { count };
    },
    { mutates: false },
  );
}

export async function cancelLabel(input: { id: number }) {
  return inventoryAction(
    "inventory:edit",
    async ({ log }) => {
      const { id: jobId } = z.object({ id }).parse(input);
      await cancelPrintJob(jobId);
      log({ action: "label.cancel", label: `Pedido n.º ${jobId}` });
    },
    { mutates: false },
  );
}

export async function retryLabels(input: { ids: number[] }) {
  return inventoryAction(
    "inventory:edit",
    async ({ log }) => {
      const count = await retryPrintJobs(z.object({ ids: z.array(id).min(1).max(200) }).parse(input).ids);
      bustPrintGate();
      log({ action: "label.retry", label: `${count} ${count === 1 ? "etiqueta" : "etiquetas"}` });
      return { count };
    },
    { mutates: false },
  );
}

export type PrinterStatus = {
  printer: { model: string; tapeMm: number } | null;
  /** Há etiquetas à espera há mais de um minuto: o PC da sala não as veio buscar. */
  stuck: boolean;
  jobs: { id: number; name: string; status: InvPrintJob["status"]; error: string; userName: string | null }[];
};

/** Estado da máquina da sala e últimos pedidos. */
export async function printerStatus() {
  return inventoryAction<PrinterStatus>(
    "inventory:read",
    async () => {
      const [state, jobs] = await Promise.all([getPrinterState(), recentPrintJobs()]);
      const waited = Math.max(0, ...jobs.filter((j) => j.status === "queued").map((j) => Date.now() - j.createdAt.getTime()));
      if (waited > 20_000) bustPrintGate(); // se a cache ficou para trás, o programa volta a ver a fila
      return {
        printer: state && { model: state.model, tapeMm: state.tapeMm },
        stuck: waited > 60_000,
        jobs: jobs.map((j) => ({ id: j.id, name: labelName(j), status: j.status, error: j.status === "failed" ? j.error : "", userName: j.userName })),
      };
    },
    { mutates: false },
  );
}
