/** Árvores de sítios e categorias (qualquer profundidade). Funções puras. */
export type TreeNode = { id: number; parentId: number | null; name: string };

/** Do topo até ao próprio nó (inclusive). Protege contra ciclos. */
export function pathOf<T extends TreeNode>(nodes: readonly T[], id: number | null): T[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out: T[] = [];
  for (let cur = id != null ? byId.get(id) : undefined; cur && out.length < 64; cur = cur.parentId != null ? byId.get(cur.parentId) : undefined) {
    out.unshift(cur);
  }
  return out;
}

/** "Núcleo PST / Caixa 1 / Gaveta 1" */
export function pathLabel(nodes: readonly TreeNode[], id: number | null, sep = " / "): string {
  return pathOf(nodes, id).map((n) => n.name).join(sep);
}

/** Antepassados (sem o próprio nó), do topo para baixo. */
export function ancestors<T extends TreeNode>(nodes: readonly T[], id: number): T[] {
  return pathOf(nodes, id).slice(0, -1);
}

/** Ids do nó e de todos os descendentes. */
export function subtreeIds(nodes: readonly TreeNode[], id: number): number[] {
  const kids = new Map<number | null, number[]>();
  for (const n of nodes) kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n.id]);
  const out: number[] = [];
  const stack = [id];
  while (stack.length && out.length < 100_000) {
    const cur = stack.pop()!;
    out.push(cur);
    stack.push(...(kids.get(cur) ?? []));
  }
  return out;
}

/** Mudar o pai de `id` para `newParentId` criaria um ciclo? */
export function wouldCycle(nodes: readonly TreeNode[], id: number, newParentId: number | null): boolean {
  if (newParentId == null) return false;
  return newParentId === id || subtreeIds(nodes, id).includes(newParentId);
}

export type TreeEntry<T extends TreeNode> = T & { children: TreeEntry<T>[]; depth: number };

/** Lista plana → árvore ordenada por nome. */
export function buildTree<T extends TreeNode>(nodes: readonly T[]): TreeEntry<T>[] {
  const kids = new Map<number | null, T[]>();
  for (const n of nodes) kids.set(n.parentId, [...(kids.get(n.parentId) ?? []), n]);
  const make = (parent: number | null, depth: number): TreeEntry<T>[] =>
    (kids.get(parent) ?? [])
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name, "pt"))
      .map((n) => ({ ...n, depth, children: make(n.id, depth + 1) }));
  return make(null, 0);
}
