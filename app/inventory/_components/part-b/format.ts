import { fmtQty } from "@/lib/inventory/quantity";

export const KIND_LABEL: Record<string, string> = {
  consumable: "Consumível",
  tool: "Ferramenta",
  hazmat: "Material perigoso",
  flight_hw: "Hardware de voo",
};
/** Ferramentas e hardware de voo contam-se por unidades (com código A); o resto por lotes de stock. */
export const isUnitKind = (kind: string) => kind === "tool" || kind === "flight_hw";

export const ASSET_STATUS_LABEL: Record<string, string> = {
  available: "Disponível",
  broken: "Avariada",
  in_repair: "Em reparação",
  retired: "Abatida",
  on_loan: "Emprestada",
};

export function qtyText(quantity: number, state: string, unit: string): string {
  if (state === "uncounted") return "não contado";
  return `${state === "approx" ? "~" : ""}${fmtQty(quantity)}${unit ? ` ${unit}` : ""}`;
}

const day = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "short", year: "numeric" });
const dayTime = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
export const fmtDay = (d: Date | string | null | undefined) => (d ? day.format(new Date(d)) : "—");
export const fmtDayTime = (d: Date | string | null | undefined) => (d ? dayTime.format(new Date(d)) : "—");

/** Descarrega texto como ficheiro (só no cliente). */
export function downloadText(filename: string, text: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
