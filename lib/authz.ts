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
  ],
  editor: ["content:write", "newsletter:manage", "files:manage", "contacts:read"],
  viewer: ["applications:read", "contacts:read"],
};

export const ROLE_LABELS: Record<Role, { label: string; description: string }> = {
  owner: { label: "Owner", description: "Acesso total, incluindo gestão de utilizadores e roles." },
  admin: { label: "Admin", description: "Tudo exceto gerir utilizadores." },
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

export function can(role: Role | undefined | null, permission: Permission): boolean {
  return !!role && ROLE_PERMISSIONS[role].includes(permission);
}
