import type { InvCountState } from "@/db/schema";
import { InventoryError } from "./errors";

/** Evita ruído de vírgula flutuante (0.1+0.2) e alinha com numeric(14,3). */
export function round(q: number): number {
  return Math.round(q * 1000) / 1000;
}

export function positive(q: number): number {
  const r = round(q);
  if (!Number.isFinite(r) || r <= 0) throw new InventoryError("A quantidade tem de ser maior que zero.");
  return r;
}

export const COUNT_STATES: InvCountState[] = ["exact", "approx", "uncounted"];

export function validCountState(s: string | undefined | null): InvCountState {
  if (!s) return "exact";
  if ((COUNT_STATES as string[]).includes(s)) return s as InvCountState;
  throw new InventoryError("A contagem tem de ser exata, aproximada ou não contada.");
}

/** Juntar lotes mantém o estado menos certo. */
export function combineCounts(a: InvCountState, b: InvCountState): InvCountState {
  if (a === "uncounted" || b === "uncounted") return "uncounted";
  if (a === "approx" || b === "approx") return "approx";
  return "exact";
}

/** Livre para usar = quantidade menos reservas ativas (nunca negativo). */
export function freeQuantity(quantity: number, reserved: number): number {
  return Math.max(round(quantity - reserved), 0);
}

export type DeltaResult = { next: number };

/**
 * Quantidade depois de somar `delta` (negativo = sai):
 *  - não contado: ninguém sabe quantos há, fica 0 ("muitos");
 *  - aproximado: tirar mais do que diz esvazia o lote;
 *  - exato: nunca fica negativo.
 */
export function applyDelta(state: InvCountState, current: number, delta: number): DeltaResult {
  const next = round(current + delta);
  if (state === "uncounted") return { next: 0 };
  if (state === "approx") return { next: Math.max(next, 0) };
  if (next < 0) throw new InventoryError(`Só há ${fmtQty(current)} aqui.`);
  return { next };
}

export function fmtQty(n: number): string {
  return String(round(n)).replace(".", ",");
}

/** Juntar notas: `a (b)`. */
export function joinNotes(a: string, b: string): string {
  if (!a) return b;
  if (!b) return a;
  return `${a} (${b})`;
}

/* ---------- ler quantidades como as pessoas as escrevem em folhas de cálculo ---------- */

export type ParsedQuantity = {
  value: number;
  state: InvCountState;
  /** Unidade vinda de um sufixo ("5 m"); "" se não houver. */
  unit: string;
  /** Observação entre parênteses, ex.: "(3x4)". */
  note: string;
};

const UNCOUNTED_WORDS = new Set([
  "+++", "++", "muitos", "muitas", "muito", "muita", "demasiados", "demasiadas",
  "vários", "varios", "várias", "lots", "many", "plenty",
]);

const UNIT_ALIASES: Record<string, string> = {
  pcs: "pcs", pc: "pcs", un: "pcs", unid: "pcs", x: "pcs",
  m: "m", cm: "cm", mm: "mm", g: "g", kg: "kg", ml: "ml", l: "L",
};

const QUANTITY_RE = /^([0-9.,]+(?:\s*\+\s*[0-9.,]+)*)\s*([a-zA-Z]*)$/;
const APPROX_RE = /^(~|≈|aprox\.?|approx\.?|cerca de|ca\.)\s*/;

/** Entende "12", "12,5", "9+1", "25+2+3", "~10", "12 (3x4)", "5 m", "530 PCS" e "+++"/"muitos". */
export function parseQuantity(input: string): ParsedQuantity {
  let s = input.trim();
  const p: ParsedQuantity = { value: 0, state: "exact", unit: "", note: "" };
  if (s === "") return p;
  if (UNCOUNTED_WORDS.has(s.toLowerCase())) {
    p.state = "uncounted";
    return p;
  }
  const paren = s.indexOf("(");
  if (paren >= 0) {
    p.note = s.slice(paren).trim();
    s = s.slice(0, paren).trim();
  }
  const approx = APPROX_RE.exec(s.toLowerCase());
  if (approx) {
    p.state = "approx";
    s = s.slice(approx[0].length).trim();
  }
  const m = QUANTITY_RE.exec(s);
  if (!m) {
    throw new InventoryError(`A quantidade "${s}" não é um número (usa 12, 9+1, ~10, 5 m, ou +++ para não contado).`);
  }
  let total = 0;
  for (const part of m[1].split("+")) {
    const v = Number(part.trim().replace(",", "."));
    if (!Number.isFinite(v)) throw new InventoryError(`A quantidade "${s}" não é um número.`);
    total += v;
  }
  p.value = round(total);
  if (m[2]) {
    const unit = UNIT_ALIASES[m[2].toLowerCase()];
    if (!unit) throw new InventoryError(`Quantidade "${s}": unidade "${m[2]}" desconhecida.`);
    p.unit = unit;
  }
  return p;
}
