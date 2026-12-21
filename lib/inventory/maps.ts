import type { InvMapShape } from "@/db/schema";
import { InventoryError } from "./errors";
import { parseMapLink } from "./codes";

export const MAX_MAP_SIZE = 10_000; // cm: 100 m
export const MAX_MAP_SHAPES = 500;
const SHAPE_KINDS = ["storage", "furniture", "fixture"];
const HEX = /^#[0-9a-fA-F]{6}$/;

export type MapBody = {
  name: string;
  locationId: number | null;
  width: number;
  height: number;
  shapes: InvMapShape[];
};

/**
 * Valida a planta e as formas (em cm, a partir do canto superior esquerdo). Devolve
 * a versão normalizada; os links ("L12", "I5", "S40", "A7", "C3") ficam em maiúsculas.
 * Se um link existe na base de dados é verificado depois, só para os novos.
 */
export function validateMap(b: MapBody): MapBody {
  const name = b.name.trim();
  if (!name) throw new InventoryError("O nome é obrigatório.");
  if (!(b.width > 0 && b.width <= MAX_MAP_SIZE && b.height > 0 && b.height <= MAX_MAP_SIZE)) {
    throw new InventoryError("A sala tem de ter entre 1 cm e 100 m de cada lado.");
  }
  if (b.shapes.length > MAX_MAP_SHAPES) throw new InventoryError("Uma planta tem no máximo 500 formas.");
  const ids = new Set<string>();
  const eps = 0.5; // folga para arredondamentos do editor
  const shapes = b.shapes.map((raw) => {
    const s: InvMapShape = { ...raw, label: raw.label.trim(), link: raw.link?.trim() ?? "" };
    if (!s.id || s.id.length > 40 || ids.has(s.id)) throw new InventoryError("Cada forma precisa do seu próprio id.");
    ids.add(s.id);
    if (s.label.length > 80) throw new InventoryError("Os nomes das formas têm no máximo 80 caracteres.");
    if (!SHAPE_KINDS.includes(s.kind)) throw new InventoryError("O tipo de forma tem de ser storage, furniture ou fixture.");
    if (s.color && !HEX.test(s.color)) throw new InventoryError("As cores têm de ser do género #2563eb.");
    if (!(s.w > 0 && s.h > 0 && s.x >= -eps && s.y >= -eps && s.x + s.w <= b.width + eps && s.y + s.h <= b.height + eps)) {
      throw new InventoryError("As formas têm de estar dentro da sala.");
    }
    if (s.link) {
      const l = parseMapLink(s.link);
      if (!l) throw new InventoryError("As ligações têm de ser um código como L12, I5, S40, A7 ou C3.");
      s.link = `${l.kind}${l.id}`;
    }
    return s;
  });
  return { ...b, name, shapes };
}
