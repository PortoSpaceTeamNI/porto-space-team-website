import "server-only";
import { and, eq, desc } from "drizzle-orm";
import { getTableColumns } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db, schema } from "@/db";
import { can, type Permission } from "@/lib/authz";
import { actingAs } from "@/lib/session";
import { ADMIN_ACTIONS } from "./admin-actions";
import { ADMIN_DOCS } from "./admin-docs.generated";
import type { McpPrincipal } from "./tokens";
import type { Tool } from "./tools";

/**
 * Ferramentas de ADMINISTRAÇÃO do MCP: o Claude faz o mesmo que um Admin no painel.
 * Só aparecem para contas Admin/Superadmin (permissão `mcp:manage`). Cada ação corre em nome
 * do dono do token, passa pela mesma verificação de permissões do painel e fica registada.
 * As ações vêm de app/admin/_actions (ver admin-actions.ts, gerado). Ficam de fora: utilizadores,
 * tokens/MCP, acesso dos membros e carregamento de ficheiros (não fazem sentido por aqui).
 */
const defTool = <S extends z.ZodType>(t: Tool<S>) => t as unknown as Tool;

/** Tabelas legíveis e colunas escondidas (nada de segredos). */
const RESOURCES: Record<string, { table: PgTable; hide?: string[]; permission: Permission; order?: string }> = {
  departments: { table: schema.department, permission: "departments:read", order: "position" },
  projects: { table: schema.project, permission: "projects:read", order: "position" },
  competitions: { table: schema.competition, permission: "competitions:read" },
  events: { table: schema.event, permission: "events:read" },
  sponsor_categories: { table: schema.sponsorCategory, permission: "sponsors:read", order: "position" },
  sponsors: { table: schema.sponsor, permission: "sponsors:read", order: "position" },
  timeline: { table: schema.timelineItem, permission: "history:read" },
  team: { table: schema.teamMember, permission: "team:read", hide: ["membershipFormPath"], order: "position" },
  newsletters: { table: schema.newsletter, permission: "newsletter:read" },
  newsletter_subscribers: { table: schema.newsletterSubscriber, permission: "newsletter:read" },
  applications: { table: schema.application, permission: "applications:read", hide: ["cvPath", "letterPath"] },
  application_choices: { table: schema.applicationChoice, permission: "applications:read" },
  recruitment_cycles: { table: schema.recruitmentCycle, permission: "applications:read" },
  form_fields: { table: schema.formField, permission: "form:read", order: "position" },
  interview_slots: { table: schema.interviewSlot, permission: "interviews:read" },
  contacts: { table: schema.contact, permission: "contacts:read" },
  partner_companies: { table: schema.partnerCompany, permission: "partnerships:read" },
  partner_communications: { table: schema.partnerCommunication, permission: "partnerships:read" },
  partner_tasks: { table: schema.partnerTask, permission: "partnerships:read" },
  partner_needs: { table: schema.partnerNeed, permission: "partnerships:read" },
  email_log: { table: schema.emailLog, permission: "emails:read" },
  site_settings: { table: schema.siteSetting, permission: "content:write" },
  users: { table: schema.user, permission: "users:manage", hide: ["image"] },
};
const USER_SAFE = ["id", "name", "email", "role", "approvalStatus", "createdAt"];

export const ADMIN_TOOLS: Tool[] = [
  defTool({
    name: "admin_list_actions",
    description:
      "Lista TODAS as ações de administração disponíveis (o que um Admin faz no painel): nome, permissão necessária e assinatura. Usa admin_describe_action para ver os argumentos e admin_run_action para executar. Para ler dados usa admin_list.",
    permission: "mcp:manage",
    schema: z.object({ filter: z.string().optional().describe("Texto a procurar no nome, ex.: 'sponsor', 'competition'") }),
    run: async (p, { filter }) =>
      Object.entries(ADMIN_ACTIONS)
        .filter(([name]) => !filter || name.toLowerCase().includes(filter.toLowerCase()))
        .map(([name, a]) => ({ name, permission: a.permission, allowedForYou: can(p.role, a.permission as Permission), needsConfirm: a.confirm, signature: ADMIN_DOCS[name]?.signature })),
  }),
  defTool({
    name: "admin_describe_action",
    description: "Mostra os argumentos de uma ação (assinatura e schemas zod do código). Consulta antes de executar.",
    permission: "mcp:manage",
    schema: z.object({ name: z.string() }),
    run: async (_p, { name }) => {
      const d = ADMIN_DOCS[name];
      if (!d) return { error: "Ação desconhecida. Vê admin_list_actions." };
      return { name, ...d, how: "Passa os argumentos em admin_run_action.args. Ações com um só parâmetro objeto recebem esse objeto diretamente; as outras recebem um objeto com os nomes dos parâmetros (ex.: {id, dir})." };
    },
  }),
  defTool({
    name: "admin_run_action",
    description:
      "Executa uma ação do painel de administração, em nome da tua conta e com as tuas permissões (ex.: saveCompetition, saveSponsor, setChoiceStatus, saveContent). Ações destrutivas ou de envio em massa (apagar, remover, enviar newsletter, arquivar ciclo) exigem confirm:true e devem ser confirmadas com a pessoa antes. Devolve o resultado {ok,...} da ação.",
    permission: "mcp:manage",
    write: true,
    schema: z.object({
      name: z.string().describe("Nome da ação, ver admin_list_actions"),
      args: z.record(z.string(), z.unknown()).optional().describe("Argumentos (ver admin_describe_action)"),
      confirm: z.boolean().optional().describe("true para ações destrutivas/de envio, só depois de a pessoa confirmar"),
    }),
    run: async (p, { name, args, confirm }) => {
      const a = ADMIN_ACTIONS[name];
      if (!a) return { ok: false, error: "Ação desconhecida. Vê admin_list_actions." };
      if (a.permission && !can(p.role, a.permission as Permission)) return { ok: false, error: "A tua conta não tem permissão para esta ação." };
      if (a.confirm && !confirm) return { ok: false, error: "Ação destrutiva ou de envio: confirma com a pessoa e volta a chamar com confirm:true." };
      const [u] = await db.select({ email: schema.user.email }).from(schema.user).where(eq(schema.user.id, p.userId)).limit(1);
      console.log("[mcp] admin action", name, "by", p.userId);
      return actingAs.run({ user: { id: p.userId, name: p.name, email: u?.email ?? "", role: p.role, approvalStatus: "APPROVED" }, role: p.role }, () => a.run(args ?? {}));
    },
  }),
  defTool({
    name: "admin_list",
    description: `Lê dados do site (para obter ids antes de agir). Recursos: ${Object.keys(RESOURCES).join(", ")}. filter = igualdade em colunas, ex.: {"status":"new"}.`,
    permission: "mcp:manage",
    schema: z.object({
      resource: z.enum(Object.keys(RESOURCES) as [string, ...string[]]),
      filter: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
      limit: z.number().int().min(1).max(200).optional(),
    }),
    run: async (p: McpPrincipal, { resource, filter, limit }: { resource: string; filter?: Record<string, string | number | boolean>; limit?: number }) => {
      const r = RESOURCES[resource];
      if (!r) return { error: "Recurso desconhecido." };
      if (!can(p.role, r.permission)) return { error: "A tua conta não tem acesso a este recurso." };
      const cols = getTableColumns(r.table) as Record<string, never>;
      const hidden = new Set(r.hide ?? []);
      const allowed = Object.keys(cols).filter((k) => (resource === "users" ? USER_SAFE.includes(k) : !hidden.has(k)));
      const conds = Object.entries(filter ?? {}).map(([k, v]) => {
        if (!allowed.includes(k)) throw new z.ZodError([{ code: "custom", path: [], message: `Coluna inválida: ${k}` }]);
        return eq(cols[k], v as never);
      });
      const select = Object.fromEntries(allowed.map((k) => [k, cols[k]]));
      const order = r.order && cols[r.order] ? cols[r.order] : cols.createdAt ?? undefined;
      let q = db.select(select).from(r.table).$dynamic();
      if (conds.length) q = q.where(and(...conds));
      if (order) q = q.orderBy(r.order ? (order as never) : desc(order as never));
      return q.limit(limit ?? 100);
    },
  }),
];
