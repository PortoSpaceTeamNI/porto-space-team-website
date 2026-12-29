/** Textos do histórico (usados na página, no filtro e nos testes). */

export type HistoryAccount = "site" | "inventory" | "google" | "guest";

export const ACCOUNT_LABELS: Record<HistoryAccount, string> = {
  site: "Conta do site",
  inventory: "Só inventário",
  google: "Google",
  guest: "QR antigo (sem conta)",
};

export const ACTION_LABELS = {
  "item.create": "Criou artigo",
  "item.update": "Editou artigo",
  "item.photo": "Mudou a foto",
  "item.delete": "Apagou artigo",
  "stock.receive": "Recebeu stock",
  "stock.take": "Tirou",
  "stock.return": "Devolveu ao stock",
  "stock.move": "Moveu",
  "stock.adjust": "Contou",
  "stock.write_off": "Abateu",
  "stock.update": "Editou lote",
  "stock.delete": "Apagou lote",
  "asset.create": "Criou unidade",
  "asset.update": "Editou unidade",
  "asset.delete": "Apagou unidade",
  "loan.borrow": "Pediu emprestado",
  "loan.return": "Devolveu empréstimo",
  "reservation.create": "Reservou",
  "reservation.release": "Libertou reserva",
  "location.create": "Criou sítio",
  "location.update": "Editou sítio",
  "location.delete": "Apagou sítio",
  "category.create": "Criou categoria",
  "category.update": "Editou categoria",
  "category.delete": "Apagou categoria",
  "map.create": "Criou planta",
  "map.update": "Editou planta",
  "map.delete": "Apagou planta",
  "label.print": "Imprimiu etiquetas",
  "label.cancel": "Cancelou etiqueta",
  "label.retry": "Voltou a imprimir",
  "import.csv": "Importou CSV",
  "profile.departments": "Mudou os seus departamentos",
} as const;
export type HistoryAction = keyof typeof ACTION_LABELS;

/** Filtro por tipo: o prefixo da ação. */
export const HISTORY_GROUPS: { key: string; label: string }[] = [
  { key: "loan", label: "Empréstimos" },
  { key: "stock", label: "Stock" },
  { key: "reservation", label: "Reservas" },
  { key: "item", label: "Artigos" },
  { key: "asset", label: "Unidades" },
  { key: "location", label: "Sítios" },
  { key: "category", label: "Categorias" },
  { key: "map", label: "Plantas" },
  { key: "label", label: "Etiquetas" },
  { key: "import", label: "Importações" },
  { key: "profile", label: "Perfil" },
];

export type HistoryEntity = "item" | "stock" | "asset" | "location" | "map";
const ENTITY_PATHS: Record<HistoryEntity, string> = { item: "items", stock: "stock", asset: "assets", location: "locations", map: "" };

/** Página do que foi mexido (null se não tem página ou se esta ação o apagou). */
export function historyHref(r: { action: string; entity: string; entityId: number | null }): string | null {
  if (r.entityId == null || r.action.endsWith(".delete") || !(r.entity in ENTITY_PATHS)) return null;
  return r.entity === "map" ? `/inventory/map?m=${r.entityId}` : `/inventory/${ENTITY_PATHS[r.entity as HistoryEntity]}/${r.entityId}`;
}

type Value = string | number | null | undefined;
const show = (v: Value) => (v == null || v === "" ? "vazio" : `«${v}»`);

/** O que mudou numa edição: "Nome: «A» → «B» · Descrição". Textos longos só dizem que mudaram. */
export function changes(pairs: Record<string, [Value, Value]>): string {
  return Object.entries(pairs)
    .filter(([, [a, b]]) => (a ?? "") !== (b ?? ""))
    .map(([label, [a, b]]) => (String(a ?? "").length > 60 || String(b ?? "").length > 60 ? label : `${label}: ${show(a)} → ${show(b)}`))
    .join(" · ");
}
