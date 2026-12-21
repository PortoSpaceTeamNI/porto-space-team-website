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
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const ALL = [...PERMISSIONS] as Permission[];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: ALL,
  admin: ALL.filter((p) => p !== "users:manage"),
  recruiter: [
    "applications:read",
    "applications:write",
    "interviews:manage",
    "contacts:read",
    "emails:read",
    "inventory:read",
  ],
  editor: ["content:read", "content:write", "newsletter:manage", "files:manage", "contacts:read", "inventory:read", "inventory:write", "partnerships:read", "partnerships:write"],
  member: ["sponsors:read", "content:read", "form:read", "inventory:read", "inventory:write", "partnerships:read", "partnerships:write"],
  viewer: ["applications:read", "contacts:read", "inventory:read", "partnerships:read"],
  // só a área autónoma /inventory; nada do /admin
  inventory: ["inventory:read", "inventory:write"],
};

export const ROLE_LABELS: Record<Role, { label: string; description: string }> = {
  owner: { label: "Superadmin", description: "Acesso total. Único que adiciona e remove pessoas e define roles." },
  admin: { label: "Admin", description: "Gere e edita tudo, mas não pode adicionar nem remover pessoas." },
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
