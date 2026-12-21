import { describe, expect, test } from "bun:test";
import { ancestors, buildTree, pathLabel, subtreeIds, wouldCycle } from "./tree";

const nodes = [
  { id: 1, parentId: null, name: "Núcleo PST" },
  { id: 2, parentId: 1, name: "Caixa 1" },
  { id: 3, parentId: 2, name: "Gaveta 1" },
  { id: 4, parentId: 1, name: "Caixa 2" },
  { id: 5, parentId: null, name: "Sala FADEUP" },
];

describe("árvores", () => {
  test("caminho e antepassados", () => {
    expect(pathLabel(nodes, 3)).toBe("Núcleo PST / Caixa 1 / Gaveta 1");
    expect(ancestors(nodes, 3).map((n) => n.id)).toEqual([1, 2]);
    expect(pathLabel(nodes, null)).toBe("");
  });
  test("subárvore", () => expect(subtreeIds(nodes, 1).sort()).toEqual([1, 2, 3, 4]));
  test("ciclos", () => {
    expect(wouldCycle(nodes, 1, 3)).toBe(true);
    expect(wouldCycle(nodes, 2, 2)).toBe(true);
    expect(wouldCycle(nodes, 3, 4)).toBe(false);
    expect(wouldCycle(nodes, 3, null)).toBe(false);
  });
  test("árvore ordenada", () => {
    const t = buildTree(nodes);
    expect(t.map((n) => n.name)).toEqual(["Núcleo PST", "Sala FADEUP"]);
    expect(t[0].children.map((n) => n.name)).toEqual(["Caixa 1", "Caixa 2"]);
    expect(t[0].children[0].children[0].depth).toBe(2);
  });
});
