"use server";

import { z } from "zod";
import { renderCodeLabel, renderLabelSvg } from "@/lib/inventory/labels";
import { queuePrintJobs } from "@/lib/inventory/ops-print";
import { siteUrl } from "@/lib/env";
import { inventoryAction } from "../_lib/guard";
import { id } from "../_lib/schemas";

const tape = z.union([z.literal(12), z.literal(24)]).optional();

/** Etiqueta (SVG em mm) de um código L/I/S/A. A UI mostra-a e imprime pelo navegador. */
export async function renderLabel(input: { kind: "L" | "I" | "S" | "A"; id: number; caption?: string; tape?: 12 | 24 }) {
  return inventoryAction(
    "inventory:read",
    async () => {
      const v = z.object({ kind: z.enum(["L", "I", "S", "A"]), id, caption: z.string().max(80).optional(), tape }).parse(input);
      return renderCodeLabel({ ...v, baseUrl: siteUrl() });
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

/** Põe etiquetas na fila `inv_print_job` (para um futuro agente de impressão local). */
export async function queueLabels(input: { jobs: { code: string; caption?: string }[] }) {
  return inventoryAction("inventory:write", async ({ actor }) => {
    const v = z.object({ jobs: z.array(z.object({ code: z.string().min(2).max(20), caption: z.string().max(80).optional() })).min(1).max(200) }).parse(input);
    return { count: (await queuePrintJobs(actor, v.jobs)).length };
  });
}
