import type { SearchOption } from "./search-pick";

/** Alguém que pode ser responsável: membro da página Equipa, já pela ordem em que deve aparecer. */
export type Person = { name: string; group: string };

export const PEOPLE_GROUPS = ["Operações", "Marketing", "Direção", "Outros membros"] as const;

/** Mesmo critério da página Equipa: sem departamento ou com cargo de direção. */
const DIRECTION = /presidente|tesoureir|l[ií]der do (invictus|icarus)/i;

/** Operações, Marketing, Direção e depois os restantes; por ordem alfabética dentro de cada grupo. */
export function orderPeople(members: { name: string; role: string; dept: string | null; year: string | null }[]): Person[] {
  const groupOf = (m: (typeof members)[number]) =>
    m.dept === "operations" ? 0 : m.dept === "marketing" ? 1 : !m.dept || DIRECTION.test(m.role) ? 2 : 3;
  const seen = new Set<string>();
  return [...members]
    // quem está em vários anos conta com o departamento do ano mais recente
    .sort((a, b) => (b.year ?? "").localeCompare(a.year ?? ""))
    .filter((m) => {
      const k = m.name.trim();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .map((m) => ({ name: m.name.trim(), g: groupOf(m) }))
    .sort((a, b) => a.g - b.g || a.name.localeCompare(b.name, "pt"))
    .map((m) => ({ name: m.name, group: PEOPLE_GROUPS[m.g] }));
}

/** Valor dos filtros para ver o que ainda não tem responsável (guardado como vazio na base de dados). */
export const UNASSIGNED = "__unassigned__";
export const UNASSIGNED_LABEL = "Não atribuído";

/** Opções do seletor. `extra` = nomes em uso que não estão na Equipa: ficam no fim, para não se perderem. */
export function peopleOptions(people: Person[], extra: (string | null | undefined)[] = [], label: (name: string) => string = (n) => n): SearchOption[] {
  const known = new Set(people.map((p) => p.name));
  const others = Array.from(new Set(extra.map((n) => n?.trim()).filter((n): n is string => !!n && !known.has(n)))).sort((a, b) => a.localeCompare(b, "pt"));
  return [
    ...people.map((p) => ({ value: p.name, label: label(p.name), group: p.group })),
    ...others.map((n) => ({ value: n, label: label(n), group: "Fora da página Equipa" })),
  ];
}
