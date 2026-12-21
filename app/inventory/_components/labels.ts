import type { InvAssetStatus, InvCountState, InvKind, InvMovementKind } from "@/db/schema";

/** Textos em português dos enums do inventário (uma só fonte, usada por toda a UI). */
export const KIND_LABELS: Record<InvKind, string> = {
  consumable: "Consumível",
  tool: "Ferramenta",
  hazmat: "Perigoso",
  flight_hw: "Hardware de voo",
};
export const KIND_ORDER: InvKind[] = ["consumable", "tool", "hazmat", "flight_hw"];

export const ASSET_STATUS_LABELS: Record<InvAssetStatus, string> = {
  available: "Disponível",
  on_loan: "Emprestada",
  broken: "Avariada",
  in_repair: "Em reparação",
  retired: "Abatida",
};
/** Estados que a pessoa pode escolher à mão (emprestada vem do empréstimo). */
export const EDITABLE_ASSET_STATUSES: Exclude<InvAssetStatus, "on_loan">[] = ["available", "broken", "in_repair", "retired"];

export const COUNT_STATE_LABELS: Record<InvCountState, string> = {
  exact: "Contagem exata",
  approx: "Estimativa",
  uncounted: "Não contado",
};

export const MOVEMENT_LABELS: Record<InvMovementKind, string> = {
  receive: "Receção",
  take: "Saída",
  return: "Devolução ao stock",
  move: "Movimento",
  adjust: "Contagem",
  write_off: "Abate",
  borrow: "Empréstimo",
  give_back: "Devolução",
  asset_create: "Unidade criada",
  asset_update: "Unidade alterada",
  reserve: "Reserva",
  unreserve: "Reserva libertada",
};
