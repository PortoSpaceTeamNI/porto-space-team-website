/**
 * Códigos curtos das etiquetas: prefixo de uma letra + id da base de dados.
 * L = sítio, I = artigo, S = lote de stock, A = unidade (ativo).
 */
export type CodeKind = "L" | "I" | "S" | "A";

export const CODE_KINDS: Record<CodeKind, string> = {
  L: "location",
  I: "item",
  S: "stock",
  A: "asset",
};

export function formatCode(kind: CodeKind, id: number): string {
  return `${kind}${id}`;
}

export type ParsedCode = { kind: CodeKind; id: number };

/**
 * Aceita o código em qualquer capitalização, com espaços, ou o URL completo
 * que o QR codifica (".../A107"). Devolve null se não for um código válido.
 */
export function parseCode(input: string): ParsedCode | null {
  let s = input.trim();
  const slash = s.lastIndexOf("/");
  if (slash >= 0) s = s.slice(slash + 1);
  s = s.toUpperCase();
  const m = /^([LISA])([1-9][0-9]*)$/.exec(s);
  if (!m) return null;
  const id = Number(m[2]);
  if (!Number.isSafeInteger(id)) return null;
  return { kind: m[1] as CodeKind, id };
}

/** Link de uma forma da planta: um código normal ou `C<id>` (categoria). */
export type MapLinkKind = CodeKind | "C";

export function parseMapLink(input: string): { kind: MapLinkKind; id: number } | null {
  const s = input.trim().toUpperCase();
  if (s.includes("/")) return null;
  const c = /^C([1-9][0-9]*)$/.exec(s);
  if (c) return { kind: "C", id: Number(c[1]) };
  return parseCode(s);
}

/** Caminho (relativo a /inventory) para onde o QR de um código aponta. */
export function codePath(kind: CodeKind, id: number): string {
  const seg = { L: "locations", I: "items", S: "stock", A: "assets" }[kind];
  return `/inventory/${seg}/${id}`;
}
