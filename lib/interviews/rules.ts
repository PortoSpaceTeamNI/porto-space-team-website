/** Regras de negócio das entrevistas (puras, partilhadas por cliente e servidor). */

/** Só se pode remarcar/cancelar com pelo menos esta antecedência. */
export const CHANGE_CUTOFF_MS = 24 * 3600 * 1000;
/** Antecedência mínima para reservar um horário (evita marcar para daqui a minutos). */
export const MIN_BOOK_LEAD_MS = 60 * 60 * 1000;

/** Ainda é possível remarcar/cancelar? (≥ 24h antes do início) */
export function canChangeBooking(startsAt: Date | number, now: number = Date.now()): boolean {
  return new Date(startsAt).getTime() - now >= CHANGE_CUTOFF_MS;
}

/** Um horário livre ainda pode ser reservado pelo candidato? */
export function isBookable(startsAt: Date | number, now: number = Date.now()): boolean {
  return new Date(startsAt).getTime() - now >= MIN_BOOK_LEAD_MS;
}

/** Duas janelas [a0,a1) e [b0,b1) sobrepõem-se? (encostadas NÃO contam) */
export function overlaps(a0: number, a1: number, b0: number, b1: number): boolean {
  return a0 < b1 && b0 < a1;
}
