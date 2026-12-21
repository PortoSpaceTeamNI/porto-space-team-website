import type { InvMapShape } from "@/db/schema";
import { parseMapLink } from "@/lib/inventory/codes";
import { pathOf, subtreeIds, type TreeNode } from "@/lib/inventory/tree";

export const KIND_LABEL: Record<InvMapShape["kind"], string> = { storage: "Armazenamento", furniture: "Mobiliário", fixture: "Fixo (porta, extintor…)" };
export const KIND_COLORS: Record<InvMapShape["kind"], string> = { storage: "#8c2d19", furniture: "#d2a86e", fixture: "#94a3b8" };
export const SWATCHES = ["#8c2d19", "#2563eb", "#16a34a", "#facc15", "#d2a86e", "#ecd9b8", "#94a3b8", "#334155"];
export const MARGIN = 12;
export const SNAP = 5;

export const shapeColor = (s: Pick<InvMapShape, "color" | "kind">) => s.color || KIND_COLORS[s.kind];

/** Preto ou branco, o que ler melhor sobre a cor da forma. */
export function inkOn(hex: string): string {
  const n = Number.parseInt(hex.slice(1), 16);
  if (!Number.isFinite(n)) return "#111827";
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#111827" : "#ffffff";
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
export const snap = (v: number) => Math.round(v / SNAP) * SNAP;

export function linkedLocation(s: Pick<InvMapShape, "link">): number | null {
  const l = parseMapLink(s.link);
  return l?.kind === "L" ? l.id : null;
}

/**
 * A forma que mostra onde um sítio está: a ligada a ele ou, para uma gaveta dentro
 * de um armário ligado, a do sítio mais próximo acima.
 */
export function shapeForLocation(shapes: readonly InvMapShape[], locs: readonly TreeNode[], id: number): InvMapShape | undefined {
  for (const n of pathOf(locs, id).reverse()) {
    const s = shapes.find((x) => linkedLocation(x) === n.id);
    if (s) return s;
  }
  return undefined;
}

/** Ids das formas que guardam algum destes sítios (ou o artigo, se ligado como I<id>). */
export function shapesHolding(shapes: readonly InvMapShape[], locs: readonly TreeNode[], locationIds: Iterable<number>, itemId?: number): Set<string> {
  const out = new Set<string>();
  for (const id of locationIds) {
    const s = shapeForLocation(shapes, locs, id);
    if (s) out.add(s.id);
  }
  if (itemId != null) for (const s of shapes) if (parseMapLink(s.link)?.kind === "I" && parseMapLink(s.link)?.id === itemId) out.add(s.id);
  return out;
}

/** Quantas coisas (lotes + unidades) há em cada forma ligada a um sítio, incluindo sub-sítios. */
export function shapeCounts(
  shapes: readonly InvMapShape[],
  locs: readonly TreeNode[],
  counts: readonly { locationId: number; stockLots: number; assets: number }[],
): Record<string, number> {
  const own = new Map(counts.map((c) => [c.locationId, c.stockLots + c.assets]));
  const out: Record<string, number> = {};
  for (const s of shapes) {
    const l = linkedLocation(s);
    if (l == null) continue;
    out[s.id] = subtreeIds(locs, l).reduce((a, id) => a + (own.get(id) ?? 0), 0);
  }
  return out;
}

export function newShapeId(): string {
  return `s${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
}
