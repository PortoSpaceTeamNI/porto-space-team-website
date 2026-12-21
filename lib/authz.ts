import type { Role } from "@/db/schema";

/**
 * Matriz de permissões. Uma única fonte de verdade, usada nas server actions
 * (verdadeira barreira de segurança) e na UI (esconder o que não se pode usar).
 */
export const PERMISSIONS = [
  "applications:read",
  "applications:write", // mudar estado, notas, arquivar
  "applications:delete",
  "interviews:manage",
  "contacts:read",
  "contacts:write",
  "content:write", // departamentos, projetos, patrocinadores, timeline, equipa, competições
  "newsletter:manage",
  "files:manage",
  "users:manage",
  "emails:read",
  "inventory:read",
  "inventory:write",
  "inventory:admin", // INVENTARIUS: editar/contar/abater tudo, gerir categorias, sítios, plantas e importações
  "partnerships:read",
  "partnerships:write",
  "sponsors:write",
  "sponsors:read", // ver (sem editar) patrocinadores
  "content:read", // ver (sem editar) projetos, competições e história
  "form:read", // ver (sem editar) o formulário de candidatura
  "notifications:manage", // quem recebe os avisos internos (só owner/admin)
  "mcp:manage", // ligar o Claude (MCP) ao site: tokens e interruptor (owner/admin)
  "inventory:access", // convidar/remover contas só-inventário (owner/admin)
  "form:manage", // editar o formulário de candidatura (só owner/admin)
  // módulos de conteúdo (permitem definir o que os membros veem/editam, ver MODULES)
  "projects:read",
  "projects:write",
  "competitions:read",
  "competitions:write",
  "events:read",
  "events:write",
  "history:read",
  "history:write",
  "departments:read",
  "departments:write",
  "team:read",
  "team:write",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL = [...PERMISSIONS] as Permission[];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: ALL,
  admin: ALL.filter((p) => p !== "users:manage" && p !== "applications:delete"), // só o Superadmin apaga candidaturas
  recruiter: [
    "applications:read",
    "applications:write",
    "interviews:manage",
    "contacts:read",
    "emails:read",
    "inventory:read",
  ],
  editor: ["content:read", "content:write", "projects:read", "projects:write", "competitions:read", "competitions:write", "events:read", "events:write", "history:read", "history:write", "departments:read", "departments:write", "team:read", "team:write", "newsletter:manage", "files:manage", "contacts:read", "inventory:read", "inventory:write", "partnerships:read", "partnerships:write"],
  member: [], // calculado a partir de MEMBER_ACCESS_DEFAULT (e das escolhas do Superadmin), ver abaixo
  viewer: ["applications:read", "contacts:read", "inventory:read", "partnerships:read"],
  // só a área autónoma /inventory; nada do /admin
  inventory: ["inventory:read", "inventory:write"],
};

/* ------------------------------------------------------------------ */
/* Acesso dos membros: o Superadmin escolhe, por módulo, o nível       */
/* ------------------------------------------------------------------ */

export type AccessLevel = "hidden" | "view" | "edit";
export type ModuleKey = "dashboard" | "inventory" | "sponsors" | "projects" | "competitions" | "events" | "history" | "departments" | "team" | "form";

export const MEMBER_MODULES: { key: ModuleKey; label: string; description: string; view: Permission[]; edit: Permission[] }[] = [
  { key: "dashboard", label: "Dashboard (parcerias)", description: "Empresas, pipeline, tarefas e comunicações.", view: ["partnerships:read"], edit: ["partnerships:write"] },
  { key: "inventory", label: "Inventário", description: "A área /inventory (ver e registar movimentos).", view: ["inventory:read"], edit: ["inventory:write"] },
  { key: "sponsors", label: "Patrocinadores", description: "Lista de patrocinadores e escalões.", view: ["sponsors:read"], edit: ["sponsors:write"] },
  { key: "projects", label: "Projetos", description: "Páginas de projeto, galerias e equipas.", view: ["projects:read"], edit: ["projects:write"] },
  { key: "competitions", label: "Competições", description: "Competições ativas e arquivadas.", view: ["competitions:read"], edit: ["competitions:write"] },
  { key: "events", label: "Eventos", description: "Eventos em que participamos.", view: ["events:read"], edit: ["events:write"] },
  { key: "history", label: "História", description: "Cronologia da página Sobre.", view: ["history:read"], edit: ["history:write"] },
  { key: "departments", label: "Departamentos", description: "Textos e vagas dos departamentos.", view: ["departments:read"], edit: ["departments:write"] },
  { key: "team", label: "Equipa", description: "Lista de membros da equipa.", view: ["team:read"], edit: ["team:write"] },
  { key: "form", label: "Formulário de candidatura", description: "Campos do formulário.", view: ["form:read"], edit: ["form:manage"] },
];

export type MemberAccess = Record<ModuleKey, AccessLevel>;
export const MEMBER_ACCESS_DEFAULT: MemberAccess = {
  dashboard: "edit",
  inventory: "edit",
  sponsors: "view",
  projects: "view",
  competitions: "view",
  events: "view",
  history: "view",
  departments: "hidden",
  team: "hidden",
  form: "view",
};

export function memberPermissions(access: Partial<MemberAccess> = {}): Permission[] {
  const out = new Set<Permission>();
  for (const m of MEMBER_MODULES) {
    const level = access[m.key] ?? MEMBER_ACCESS_DEFAULT[m.key];
    if (level === "hidden") continue;
    m.view.forEach((p) => out.add(p));
    if (level === "edit") m.edit.forEach((p) => out.add(p));
  }
  return [...out];
}

/** Aplica o acesso escolhido às permissões do role `member` (chamado ao ler a sessão). */
export function applyMemberAccess(access: Partial<MemberAccess> | null | undefined) {
  ROLE_PERMISSIONS.member = memberPermissions(access ?? {});
}
applyMemberAccess(null);

export const ROLE_LABELS: Record<Role, { label: string; description: string }> = {
  owner: { label: "Superadmin", description: "Acesso total. Único que adiciona e remove pessoas e define roles." },
  admin: { label: "Admin", description: "Gere e edita tudo, mas não pode adicionar nem remover pessoas, nem apagar candidaturas." },
  member: { label: "Membro", description: "Não edita nem apaga informação do site. Vê projetos, competições, patrocinadores, história e formulário, mas só edita o dashboard e o inventário." },
  recruiter: {
    label: "Recrutamento",
    description: "Candidaturas, entrevistas e contactos. Sem acesso a conteúdo do site.",
  },
  editor: {
    label: "Editor",
    description: "Conteúdo do site, newsletter e ficheiros. Sem acesso a candidaturas.",
  },
  viewer: { label: "Leitor", description: "Só leitura de candidaturas e contactos." },
  inventory: {
    label: "Só inventário",
    description: "Só usa a área de inventário (/inventory). Não entra no painel de administração; pode ter qualquer email.",
  },
};

/** Roles oferecidos ao convidar/alterar utilizadores (os restantes são antigos). */
export const ASSIGNABLE_ROLES: Role[] = ["owner", "admin", "member", "inventory"];

/** Roles que podem entrar no painel /admin (o role `inventory` só vê /inventory). */
export function canUseAdminPanel(role: Role | undefined | null): boolean {
  return !!role && role !== "inventory";
}

/** Roles que podem ser convidados com qualquer domínio de email (só o owner convida). */
export const ANY_DOMAIN_ROLES: Role[] = ["inventory"];

export function can(role: Role | undefined | null, permission: Permission): boolean {
  return !!role && ROLE_PERMISSIONS[role].includes(permission);
}
