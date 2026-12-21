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
  "partnerships:read",
  "partnerships:write",
  "sponsors:write",
  "sponsors:read", // ver (sem editar) patrocinadores
  "content:read", // ver (sem editar) projetos, competições e história
  "form:read", // ver (sem editar) o formulário de candidatura
  "notifications:manage", // quem recebe os avisos internos (só owner/admin)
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
};

/** Roles oferecidos ao convidar/alterar utilizadores (os restantes são antigos). */
export const ASSIGNABLE_ROLES: Role[] = ["owner", "admin", "member"];

export function can(role: Role | undefined | null, permission: Permission): boolean {
  return !!role && ROLE_PERMISSIONS[role].includes(permission);
}
