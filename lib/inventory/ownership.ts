import { InventoryError } from "./errors";

/**
 * Dono de um artigo, lote ou unidade: a equipa toda (ambos null), um projeto,
 * ou um departamento — nunca os dois. Os departamentos são os da tabela
 * `department`; o projeto de um departamento deriva do prefixo do slug.
 */
export type Owner = {
  projectId: number | null;
  departmentId: string | null;
};

export const TEAM_OWNER: Owner = { projectId: null, departmentId: null };

export function validateOwner(o: Owner): Owner {
  if (o.projectId != null && o.departmentId != null) {
    throw new InventoryError("O dono é um projeto ou um departamento, não os dois.");
  }
  return { projectId: o.projectId ?? null, departmentId: o.departmentId ?? null };
}

export type DepartmentRef = { id: string; slug: string; name: string; code?: string };
export type ProjectRef = { id: number; code: string; name: string };

/** "invictus-estruturas" → "INVICTUS"; "operations" → null (departamento transversal). */
export function projectCodeOfSlug(slug: string): string | null {
  const m = /^(invictus|icarus)-/.exec(slug.toLowerCase());
  return m ? m[1].toUpperCase() : null;
}

/** Projeto de um departamento (null se for transversal, como Operations/Marketing). */
export function projectIdOfDepartment(
  dept: Pick<DepartmentRef, "slug">,
  projects: readonly ProjectRef[],
): number | null {
  const code = projectCodeOfSlug(dept.slug);
  return code ? (projects.find((p) => p.code === code)?.id ?? null) : null;
}

/**
 * Quem está a agir: o que é preciso para decidir se pode editar.
 * `projectIds` deriva dos departamentos da própria pessoa.
 */
export type Actor = {
  userId: string;
  /** Tem `inventory:admin` (owner/admin). */
  isAdmin: boolean;
  departmentIds: readonly string[];
  projectIds: readonly number[];
};

export function makeActor(
  base: { userId: string; isAdmin: boolean },
  departmentIds: readonly string[],
  departments: readonly DepartmentRef[],
  projects: readonly ProjectRef[],
): Actor {
  const mine = departments.filter((d) => departmentIds.includes(d.id));
  const projectIds = [...new Set(mine.map((d) => projectIdOfDepartment(d, projects)).filter((x): x is number => x != null))];
  return { ...base, departmentIds: mine.map((d) => d.id), projectIds };
}

/**
 * Regras do README:
 *  - de equipa: qualquer pessoa edita;
 *  - de um projeto: membros de qualquer departamento desse projeto;
 *  - de um departamento: membros desse departamento;
 *  - qualquer coisa: inventory:admin.
 * (Tirar, devolver, mover e emprestar não passam por aqui: qualquer pessoa
 * pode, porque o registo deve refletir o que realmente aconteceu.)
 */
export function canEdit(actor: Actor, owner: Owner): boolean {
  if (actor.isAdmin) return true;
  if (owner.departmentId != null) return actor.departmentIds.includes(owner.departmentId);
  if (owner.projectId != null) return actor.projectIds.includes(owner.projectId);
  return true;
}

/** Libertar uma reserva: quem a fez, o dono dela (departamento/projeto) ou um admin. */
export function canRelease(
  actor: Actor,
  reservation: { userId: string | null; projectId: number | null; departmentId: string | null },
): boolean {
  if (actor.isAdmin) return true;
  if (reservation.userId === actor.userId) return true;
  if (reservation.projectId == null && reservation.departmentId == null) return false;
  // uma reserva de departamento guarda também o projeto: o departamento é que conta
  if (reservation.departmentId != null) return actor.departmentIds.includes(reservation.departmentId);
  return reservation.projectId != null && actor.projectIds.includes(reservation.projectId);
}

/** Texto para mensagens: "INVICTUS · Estruturas", "ICARUS", "a equipa". */
export function purposeLabel(
  purpose: { projectId: number | null; departmentId: string | null },
  projects: readonly ProjectRef[],
  departments: readonly DepartmentRef[],
): string {
  const proj = (id: number | null) => projects.find((p) => p.id === id)?.code ?? "?";
  if (purpose.departmentId != null) {
    const d = departments.find((x) => x.id === purpose.departmentId);
    if (d) return d.name;
  }
  if (purpose.projectId != null) return proj(purpose.projectId);
  return "a equipa";
}

/** Para quê se usa algo (para o registo). `departmentId` implica o projeto do departamento. */
export type Purpose = {
  projectId: number | null;
  departmentId: string | null;
  note: string;
};

/** Preenche o projeto quando só há departamento; recusa departamento de outro projeto. */
export function resolvePurpose(
  p: { projectId?: number | null; departmentId?: string | null; note?: string },
  projects: readonly ProjectRef[],
  departments: readonly DepartmentRef[],
): Purpose {
  const note = (p.note ?? "").trim();
  if (p.departmentId == null) return { projectId: p.projectId ?? null, departmentId: null, note };
  const d = departments.find((x) => x.id === p.departmentId);
  if (!d) throw new InventoryError("Departamento desconhecido.");
  const dp = projectIdOfDepartment(d, projects);
  if (p.projectId != null && dp != null && p.projectId !== dp) {
    throw new InventoryError(`O departamento "${d.name}" não é desse projeto.`);
  }
  return { projectId: dp ?? p.projectId ?? null, departmentId: d.id, note };
}
