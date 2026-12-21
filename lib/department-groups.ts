/**
 * Agrupa departamentos por projeto, com INVICTUS primeiro, depois ICARUS e por fim os
 * transversais (Operações, Marketing…). O projeto vem do prefixo do slug ("invictus-…",
 * "icarus-…"); dentro de cada grupo mantém-se a ordem recebida (position).
 */
export type DepartmentGroupKey = "invictus" | "icarus" | "team";
export const DEPARTMENT_GROUP_ORDER: DepartmentGroupKey[] = ["invictus", "icarus", "team"];

export const departmentGroupOf = (slug: string): DepartmentGroupKey =>
  slug.startsWith("invictus-") ? "invictus" : slug.startsWith("icarus-") ? "icarus" : "team";

export function groupDepartments<T extends { slug: string }>(items: T[]): { key: DepartmentGroupKey; items: T[] }[] {
  return DEPARTMENT_GROUP_ORDER.map((key) => ({ key, items: items.filter((d) => departmentGroupOf(d.slug) === key) })).filter((g) => g.items.length > 0);
}
