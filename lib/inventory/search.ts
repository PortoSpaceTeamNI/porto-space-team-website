import { SYNONYM_GROUPS } from "./synonyms-data";

/**
 * Pesquisa como as pessoas escrevem: sem acentos ("resistencia" encontra
 * "Resistência"), plural/singular ("porcas" → "Porca"), pt/en ("capacitor" →
 * "Condensador"), "ohm" por Ω e "u" por µ, unidades coladas ("10kohm",
 * "100nf") e palavras cortadas ("cond"). Porta de INVENTARIUS search.go.
 */

export type SearchField = { text: string; weight: number };

const SYMBOLS = /ω|μ|ohms/g;

/** Minúsculas, sem acentos, símbolos de unidades escritos por extenso. */
export function normalize(s: string): string {
  const folded = s.normalize("NFKD").replace(/\p{Mn}/gu, "").normalize("NFC").toLowerCase();
  return folded.replace(SYMBOLS, (m) => (m === "ω" ? " ohm " : m === "μ" ? "u" : "ohm"));
}

const isLetter = (c: string) => /\p{L}/u.test(c);
const isDigit = (c: string) => /\p{Nd}/u.test(c);

/** Palavras do texto normalizado; casas decimais ficam juntas ("2.2", "0,47" → "0.47"). */
export function tokens(s: string): string[] {
  const rs = Array.from(normalize(s));
  const out: string[] = [];
  let b = "";
  const flush = () => {
    if (b) out.push(b);
    b = "";
  };
  rs.forEach((r, i) => {
    if (isLetter(r) || isDigit(r)) b += r;
    else if ((r === "." || r === ",") && b !== "" && i + 1 < rs.length && isDigit(rs[i - 1]) && isDigit(rs[i + 1])) b += ".";
    else flush();
  });
  flush();
  return out;
}

/** Plurais pt/en → singular. */
export function stem(w: string): string {
  const n = w.length;
  if (n <= 3 || !isLetter(w[n - 1])) return w;
  if (w.endsWith("oes")) return w.slice(0, n - 3) + "ao";
  if (w.endsWith("ais")) return w.slice(0, n - 3) + "al";
  if (["res", "zes", "les", "ses", "xes", "ches"].some((s) => w.endsWith(s))) return w.slice(0, n - 2);
  if (w.endsWith("ss")) return w;
  if (w.endsWith("s")) return w.slice(0, n - 1);
  return w;
}

const SYNONYMS: Map<string, string[]> = (() => {
  const m = new Map<string, string[]>();
  for (const line of SYNONYM_GROUPS.split("\n")) {
    if (line.trim().startsWith("#")) continue;
    const words = line.trim().split(/\s+/).filter(Boolean);
    for (const w of words) {
      const k = stem(w);
      for (const o of words) if (o !== w) m.set(k, [...(m.get(k) ?? []), o]);
    }
  }
  return m;
})();

/** Palavras do outro idioma; a partir de 4 letras expande também enquanto se escreve ("capac"). */
export function translations(w: string): string[] {
  const ws = stem(w);
  const found: string[][] = [];
  if (ws.length < 4) {
    const v = SYNONYMS.get(ws);
    if (v) found.push(v);
  } else {
    for (const [k, v] of SYNONYMS) if (k.startsWith(ws)) found.push(v);
  }
  const seen = new Set([w]);
  const out: string[] = [];
  for (const v of found) {
    for (const t of v) {
      if (!seen.has(t)) {
        seen.add(t);
        out.push(t);
      }
    }
  }
  return out.sort();
}

type Alt = { parts: string[]; factor: number; whole: boolean };
export type Query = { words: Alt[][] };

const hasDigit = (s: string) => /\p{Nd}/u.test(s);

/** Uma palavra que cola número e unidade ("10kohm") também pode casar por partes ("10k" + "ohm"). */
export function parseQuery(q: string): Query {
  const words: Alt[][] = [];
  for (const w of tokens(q)) {
    const alts: Alt[] = [{ parts: [w], factor: 1, whole: false }];
    for (let i = 1; i < w.length; i++) {
      const left = w.slice(0, i);
      const right = w.slice(i);
      if (hasDigit(left) && !hasDigit(right)) alts.push({ parts: [left, right], factor: 0.9, whole: false });
    }
    // uma tradução curta ("cap", "pot") tem de ser palavra inteira, senão "pot" achava "Potência"
    for (const t of translations(w)) alts.push({ parts: [t], factor: 0.95, whole: t.length < 4 });
    words.push(alts);
  }
  return { words };
}

export const queryIsEmpty = (q: Query) => q.words.length === 0;

type Token = { word: string; stem: string };
export type Doc = { fields: Token[][]; weight: number[] };

export function makeDoc(fields: SearchField[]): Doc {
  return {
    fields: fields.map((f) => tokens(f.text).map((t) => ({ word: t, stem: stem(t) }))),
    weight: fields.map((f) => f.weight),
  };
}

/** Mesma palavra 3, início de palavra 1 (salvo `whole`), +0,5 se for a primeira do campo; × peso do campo. */
function matchPart(d: Doc, p: string, whole: boolean): number {
  const ps = stem(p);
  let best = 0;
  d.fields.forEach((ts, i) => {
    ts.forEach((t, j) => {
      let s = 0;
      if (t.word === p || t.stem === ps) s = 3;
      else if (whole) s = 0;
      else if (t.word.startsWith(p) || t.stem.startsWith(ps)) s = 1;
      if (s > 0 && j === 0) s += 0.5;
      s *= d.weight[i];
      if (s > best) best = s;
    });
  });
  return best;
}

/** Pontuação do documento, ou null se não casar. */
export function scoreDoc(q: Query, d: Doc): number | null {
  let total = 0;
  for (const alts of q.words) {
    let best = 0;
    for (const a of alts) {
      let s = 0;
      for (const p of a.parts) {
        const ps = matchPart(d, p, a.whole);
        if (ps === 0) {
          s = 0;
          break;
        }
        s += ps;
      }
      best = Math.max(best, s * a.factor);
    }
    if (best === 0) return null;
    total += best;
  }
  return total;
}

/** Índices dos documentos que casam, melhor primeiro; empates mantêm a ordem original. */
export function rank(q: Query, docs: Doc[]): number[] {
  const hits: { i: number; score: number }[] = [];
  docs.forEach((d, i) => {
    const s = scoreDoc(q, d);
    if (s != null) hits.push({ i, score: s });
  });
  hits.sort((a, b) => b.score - a.score || a.i - b.i);
  return hits.map((h) => h.i);
}

/* ---------- pesquisa de artigos ---------- */

const KIND_WORDS: Record<string, string> = {
  consumable: "consumable consumivel componente peca part",
  tool: "tool ferramenta equipamento equipment",
  hazmat: "hazmat hazardous perigoso quimico chemical",
  flight_hw: "flight hardware voo foguete rocket",
};

export type SearchableItem = {
  name: string;
  kind: string;
  package: string;
  mpn: string;
  labelText: string;
  manufacturer: string;
  description: string;
  categoryPath: string;
};

export function itemDoc(it: SearchableItem): Doc {
  return makeDoc([
    { text: it.name, weight: 3 },
    { text: `${it.package} ${it.mpn} ${it.labelText}`, weight: 2 },
    { text: it.categoryPath, weight: 1.5 },
    { text: it.manufacturer, weight: 1 },
    { text: KIND_WORDS[it.kind] ?? "", weight: 0.8 },
    { text: it.description, weight: 0.5 },
  ]);
}

/** Artigos que casam com `q`, melhor primeiro; com `q` vazio devolve-os todos (ordem original). */
export function searchItems<T extends SearchableItem>(items: readonly T[], q: string, limit = 50): T[] {
  const query = parseQuery(q);
  if (queryIsEmpty(query)) return items.slice(0, limit);
  const order = rank(query, items.map(itemDoc));
  return order.slice(0, limit).map((i) => items[i]);
}
