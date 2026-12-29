import { NextResponse } from "next/server";
import { z } from "zod";
import { printKeyValid, syncAgent } from "@/lib/inventory/print-agent";

export const dynamic = "force-dynamic";

const report = z.object({
  started: z.boolean().optional(),
  results: z.array(z.object({ id: z.number().int().positive(), error: z.string().max(2000).transform((s) => s.slice(0, 300)) })).max(200).optional(),
  printer: z.object({ model: z.string().max(60), tapeMm: z.number().int().min(0).max(100), error: z.string().max(2000).transform((s) => s.slice(0, 300)) }).optional(),
});

/**
 * Usado só pelo programa de impressão do PC da sala (`tools/print-agent`):
 * diz como correram as etiquetas anteriores e recebe as próximas.
 * Autenticação: `Authorization: Bearer pst_print_…` (Definições → Impressora de etiquetas).
 */
export async function POST(req: Request) {
  const key = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!(await printKeyValid(key))) return NextResponse.json({ error: "Chave inválida" }, { status: 401 });
  const body = report.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  return NextResponse.json(await syncAgent(body.data));
}
