import "server-only";
import { desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { can, type Permission } from "@/lib/authz";
import { loadActor } from "@/lib/inventory/context";
import { InventoryError } from "@/lib/inventory/errors";
import { getItemDetail, listLowStock, listOpenLoans, searchAll } from "@/lib/inventory/queries";
import { describe, joinDetails, recordHistory } from "@/lib/inventory/history";
import { returnStock, takeStock } from "@/lib/inventory/ops-stock";
import { fmtQty } from "@/lib/inventory/quantity";
import { ADMIN_TOOLS } from "./admin-tools";
import type { McpPrincipal } from "./tokens";

/**
 * Registo de ferramentas do MCP. Para acrescentar uma: novo objeto em TOOLS com
 * `permission` (a mesma do painel) e `run`. As permissões são as do dono do token,
 * por isso o Claude nunca vê/faz mais do que a própria pessoa. `write: true` marca
 * ferramentas que alteram dados (ficam no histórico em nome da pessoa).
 */
export type Tool<S extends z.ZodType = z.ZodType> = {
  name: string;
  description: string;
  permission: Permission;
  write?: boolean;
  schema: S;
  run: (ctx: McpPrincipal, args: z.infer<S>) => Promise<unknown>;
};

const defTool = <S extends z.ZodType>(t: Tool<S>) => t as unknown as Tool;
const num = z.number().int().positive();

/** O que o assistente faz no stock também fica no histórico, em nome do dono do token. */
async function logStock(p: McpPrincipal, action: "stock.take" | "stock.return", stockId: number, quantity: number, note?: string) {
  const [[u], d] = await Promise.all([db.select({ email: schema.user.email }).from(schema.user).where(eq(schema.user.id, p.userId)).limit(1), describe.stock(stockId)]);
  await recordHistory({ id: p.userId, name: p.name, email: u?.email ?? "", role: p.role }, [
    { action, entity: "stock", entityId: stockId, label: d.label, details: joinDetails(`${fmtQty(quantity)} ${d.unit}`.trim(), d.place, note, "via Claude (MCP)") },
  ]);
}

const actorOf = (p: McpPrincipal) => loadActor(p.userId, can(p.role, "inventory:admin"));

export const TOOLS: Tool[] = [
  defTool({
    name: "inventory_search",
    description: "Procura no inventário da equipa (artigos e sítios), em português ou inglês. Aceita também códigos (I5, S40, A7, L12).",
    permission: "inventory:read",
    schema: z.object({ query: z.string().min(1).describe("O que procurar, ex.: 'resistências 10k' ou 'caixa 1'") }),
    run: async (_p, { query }) => {
      const r = await searchAll(query);
      return {
        code: r.code,
        items: r.items.slice(0, 15).map((i) => ({ id: i.id, name: i.name, kind: i.kind, unit: i.unit, total: i.totalQuantity, reserved: i.reservedQuantity, units: i.assetCount, available: i.availableCount, lowStock: i.lowStock })),
        locations: r.locations.slice(0, 10).map((l) => ({ id: l.id, path: l.path })),
      };
    },
  }),
  defTool({
    name: "inventory_item",
    description: "Detalhe de um artigo: lotes de stock (com id para tirar/devolver), ferramentas/unidades, reservas e movimentos recentes.",
    permission: "inventory:read",
    schema: z.object({ itemId: num }),
    run: async (p, { itemId }) => {
      const d = await getItemDetail(await actorOf(p), itemId);
      if (!d) return { error: "Artigo não encontrado." };
      return {
        item: { id: d.item.id, name: d.item.name, unit: d.item.unit, total: d.item.totalQuantity, lowStock: d.item.lowStock },
        stock: d.stock.map((s) => ({ stockId: s.id, location: s.locationPath, quantity: s.quantity, reserved: s.reserved, free: s.free, lot: s.lot })),
        assets: d.assets.map((a) => ({ assetId: a.id, location: a.locationPath, status: a.status, loan: a.loan })),
        reservations: d.reservations.length,
        recentMovements: d.movements.slice(0, 10).map((m) => ({ kind: m.kind, by: m.userName, at: m.at })),
      };
    },
  }),
  defTool({
    name: "inventory_low_stock",
    description: "Artigos abaixo do stock mínimo definido.",
    permission: "inventory:read",
    schema: z.object({}),
    run: async () => (await listLowStock()).map((i) => ({ id: i.id, name: i.name, total: i.totalQuantity, minStock: i.minStock, unit: i.unit })),
  }),
  defTool({
    name: "inventory_open_loans",
    description: "Ferramentas emprestadas neste momento e a quem.",
    permission: "inventory:read",
    schema: z.object({}),
    run: async () => listOpenLoans(),
  }),
  defTool({
    name: "inventory_take_stock",
    description: "Tira uma quantidade de um lote de stock (fica registado em nome do dono do token). Usa o stockId de inventory_item.",
    permission: "inventory:write",
    write: true,
    schema: z.object({ stockId: num, quantity: z.number().positive(), note: z.string().max(300).optional().describe("Para que é (ex.: projeto)") }),
    run: async (p, { stockId, quantity, note }) => {
      const s = await takeStock(await actorOf(p), stockId, quantity, { note: [note, "via Claude (MCP)"].filter(Boolean).join(" · ") });
      await logStock(p, "stock.take", stockId, quantity, note);
      return { ok: true, remaining: s.quantity };
    },
  }),
  defTool({
    name: "inventory_return_stock",
    description: "Devolve uma quantidade a um lote de stock (fica registado).",
    permission: "inventory:write",
    write: true,
    schema: z.object({ stockId: num, quantity: z.number().positive(), note: z.string().max(300).optional() }),
    run: async (p, { stockId, quantity, note }) => {
      const s = await returnStock(await actorOf(p), stockId, quantity, { note: [note, "via Claude (MCP)"].filter(Boolean).join(" · ") });
      await logStock(p, "stock.return", stockId, quantity, note);
      return { ok: true, quantity: s.quantity };
    },
  }),
  defTool({
    name: "applications_recent",
    description: "Candidaturas recentes (não arquivadas): nome, curso, ano, escolhas por preferência e estado. Sem emails nem contactos.",
    permission: "applications:read",
    schema: z.object({ limit: z.number().int().min(1).max(50).default(20) }),
    run: async (_p, { limit }) => {
      const apps = await db.select().from(schema.application).where(isNull(schema.application.archivedAt)).orderBy(desc(schema.application.createdAt)).limit(limit);
      const depts = new Map((await db.select().from(schema.department)).map((d) => [d.id, d.name.pt]));
      const out = [];
      for (const a of apps) {
        const ch = await db.select().from(schema.applicationChoice).where(eq(schema.applicationChoice.applicationId, a.id));
        out.push({
          ref: a.ref,
          name: a.name,
          course: a.course,
          year: a.yearOfStudy,
          at: a.createdAt,
          choices: ch.sort((x, y) => x.preference - y.preference).map((c) => ({ pref: c.preference, department: depts.get(c.departmentId) ?? "?", status: c.status })),
        });
      }
      return out;
    },
  }),
  defTool({
    name: "competitions_list",
    description: "Competições do site (incluindo arquivadas, marcadas).",
    permission: "competitions:read",
    schema: z.object({}),
    run: async () =>
      (await db.select().from(schema.competition).orderBy(desc(schema.competition.startsAt))).map((c) => ({
        name: c.name, startsAt: c.startsAt, endsAt: c.endsAt, location: c.location, visible: c.visible, archived: !!c.archivedAt,
      })),
  }),
];

export const ALL_TOOLS = (): Tool[] => [...TOOLS, ...ADMIN_TOOLS];

export const toolsFor = (role: McpPrincipal["role"]) => ALL_TOOLS().filter((t) => can(role, t.permission));

export function describeTool(t: Tool) {
  const inputSchema = { ...(z.toJSONSchema(t.schema) as Record<string, unknown>) };
  delete inputSchema.$schema;
  return { name: t.name, description: t.description + (t.write ? " [altera dados]" : ""), inputSchema, annotations: { readOnlyHint: !t.write } };
}

export async function callTool(p: McpPrincipal, name: string, rawArgs: unknown) {
  const t = ALL_TOOLS().find((x) => x.name === name);
  if (!t || !can(p.role, t.permission)) return { isError: true, content: [{ type: "text", text: "Ferramenta indisponível para esta conta." }] };
  try {
    const args = t.schema.parse(rawArgs ?? {});
    const result = await t.run(p, args);
    return { content: [{ type: "text", text: JSON.stringify(result, null, 1) }] };
  } catch (e) {
    const msg = e instanceof z.ZodError ? `Argumentos inválidos: ${e.issues.map((i) => i.message).join("; ")}` : e instanceof InventoryError ? e.message : "Erro ao executar a ferramenta.";
    if (!(e instanceof z.ZodError) && !(e instanceof InventoryError)) console.error("[mcp]", name, e);
    return { isError: true, content: [{ type: "text", text: msg }] };
  }
}
