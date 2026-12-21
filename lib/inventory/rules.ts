import type { InvCountState } from "@/db/schema";
import { combineCounts, fmtQty, freeQuantity, round } from "./quantity";
import { ConflictError, InventoryError } from "./errors";

/**
 * Regras puras (sem base de dados) de reservas e movimentos de stock.
 * A camada ops-* lê o estado, chama estas funções para decidir e escreve com
 * SQL atómico e guardado (ver sql.ts).
 */

/** Hoje em Lisboa (YYYY-MM-DD): as datas `until` e `expires_on` são dias, não instantes. */
export function todayLisbon(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Lisbon" }).format(now);
}

export type ReservationLike = {
  quantity: number;
  until: string | null;
  releasedAt: Date | null;
};

/** Ativa = não libertada e não passada da data `until` (inclusive). */
export function isActive(r: ReservationLike, today: string = todayLisbon()): boolean {
  return r.releasedAt == null && (r.until == null || r.until >= today);
}

export type TakePlan = {
  /** Quanto sai da reserva usada (ela é gasta). */
  fromReservation: number;
  /** Quanto sai do stock livre. */
  fromFree: number;
  /** Nota a juntar ao movimento ("usou stock reservado"). */
  note: string;
};

/**
 * Tirar (ou abater) `qty` de um lote: se for da reserva `reservation`, essa
 * parte consome a reserva; o resto não pode entrar nas reservas de outros sem
 * `override` (confirmado pela pessoa), e isso fica registado no histórico.
 * Sem contagem (`uncounted`) não há "livre" para proteger.
 */
export function planTake(p: {
  state: InvCountState;
  quantity: number;
  /** Soma das reservas ativas do lote (inclui `reservation`). */
  reserved: number;
  qty: number;
  reservation?: { quantity: number } | null;
  override: boolean;
  /** Descrição das reservas, para a mensagem de conflito. */
  summary?: () => string;
}): TakePlan {
  const use = p.reservation ? Math.min(p.qty, p.reservation.quantity) : 0;
  const fromFree = round(p.qty - use);
  const free = freeQuantity(p.quantity, p.reserved);
  if (fromFree <= free || p.state === "uncounted") return { fromReservation: use, fromFree, note: "" };
  if (!p.override) {
    throw new ConflictError(
      `Só há ${fmtQty(free)} livre; o resto está reservado${p.summary ? `: ${p.summary()}` : ""}.`,
    );
  }
  return { fromReservation: use, fromFree, note: "usou stock reservado" };
}

export type AssetReservationLike = {
  userId: string | null;
  projectId: number | null;
  departmentId: string | null;
  note: string;
};

/**
 * Emprestar uma unidade reservada para outros pede confirmação. Pode-se
 * emprestar para o departamento/projeto que a reservou, ou quem a reservou.
 * Devolve a nota do movimento ("" se está tudo bem).
 */
export function planBorrow(p: {
  reservation: AssetReservationLike | null;
  userId: string;
  purpose: { projectId: number | null; departmentId: string | null };
  override: boolean;
  label: string;
}): string {
  const r = p.reservation;
  if (!r) return "";
  const sameDept = r.departmentId != null && p.purpose.departmentId != null && r.departmentId === p.purpose.departmentId;
  const sameProject =
    r.departmentId == null && r.projectId != null && p.purpose.projectId != null && r.projectId === p.purpose.projectId;
  if (r.userId === p.userId || sameDept || sameProject) return "";
  if (p.override) return `emprestado estando reservado para ${p.label}`;
  throw new ConflictError(`Está reservado para ${p.label} ("${r.note}").`);
}

/* ---------- contagem (inventário) ---------- */

export type AdjustPlan =
  | { noop: true }
  | { noop: false; next: number; state: InvCountState; delta: number; note: string };

/** Acertar a quantidade contada, registando a diferença. */
export function planAdjust(p: {
  current: { quantity: number; state: InvCountState };
  counted: number;
  state: InvCountState;
  note: string;
}): AdjustPlan {
  const counted = p.state === "uncounted" ? 0 : round(p.counted);
  if (!Number.isFinite(counted) || counted < 0) throw new InventoryError("A quantidade não pode ser negativa.");
  let delta = round(counted - p.current.quantity);
  if (delta === 0 && p.state === p.current.state) return { noop: true };
  let note = p.note;
  const join = (a: string, b: string) => (a ? `${a} (${b})` : b);
  if (p.current.state === "uncounted" && p.state !== "uncounted") {
    note = join(note, "primeira contagem");
    delta = counted;
  } else if (p.state === "uncounted") {
    note = join(note, "marcado como não contado");
    delta = 0;
  } else if (p.state === "approx") {
    note = join(note, "estimativa");
  }
  return { noop: false, next: counted, state: p.state, delta, note };
}

/* ---------- mover ---------- */

export type MovePlan =
  /** Lote não contado: não se separa "alguns", o lote inteiro muda de sítio. */
  | { kind: "relocate"; delta: 0 }
  /** Existe lote igual no destino: junta lá. */
  | { kind: "merge"; qty: number; destQuantity: number; destState: InvCountState; srcLeft: number }
  /** Move tudo e não há igual no destino: a própria linha (e etiqueta) muda de sítio. */
  | { kind: "relocate_whole"; qty: number }
  /** Move parte: cria um lote novo no destino. */
  | { kind: "split"; qty: number; srcLeft: number };

export function planMove(p: {
  src: { quantity: number; state: InvCountState; locationId: number };
  qty: number;
  toLocationId: number;
  dest: { quantity: number; state: InvCountState } | null;
}): MovePlan {
  if (p.src.locationId === p.toLocationId) throw new InventoryError("Já está lá.");
  if (p.src.state === "uncounted") return { kind: "relocate", delta: 0 };
  if (p.qty > p.src.quantity) throw new InventoryError(`Só há ${fmtQty(p.src.quantity)} aqui para mover.`);
  if (p.dest) {
    const state = combineCounts(p.dest.state, p.src.state);
    return {
      kind: "merge",
      qty: p.qty,
      destQuantity: state === "uncounted" ? 0 : round(p.dest.quantity + p.qty),
      destState: state,
      srcLeft: round(p.src.quantity - p.qty),
    };
  }
  if (p.qty === p.src.quantity) return { kind: "relocate_whole", qty: p.qty };
  return { kind: "split", qty: p.qty, srcLeft: round(p.src.quantity - p.qty) };
}
