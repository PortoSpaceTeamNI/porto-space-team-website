import { lisbonToDateStrict, addDays, isDay, minToTime, timeToMin, weekdayOf, lisbonDayKey, lisbonTimeOfDay } from "./lisbon-time";
import { overlaps } from "./rules";

export type Range = { start: Date; end: Date };

export type BulkInput = {
  from: string;
  to: string;
  windowStart: string; // "HH:MM" hora de Lisboa
  windowEnd: string;
  durationMin: number;
  gapMin: number;
  weekdays: number[]; // 0=domingo
};

export const MAX_RANGE_DAYS = 92;
export const MAX_SLOTS_PER_REQUEST = 400;

export type GenerateResult =
  | { ok: true; ranges: Range[]; past: number; nonexistent: number }
  | { ok: false; error: string };

/**
 * Gera os horários (data × dias da semana × janela × duração × intervalo).
 * A janela é percorrida em TEMPO REAL (ms), partindo do instante UTC da hora de início local;
 * por isso, em dias de mudança de hora a duração de cada horário é sempre exata.
 * Horários que começariam numa hora local inexistente (salto da primavera) são ignorados;
 * horários que já passaram também (contados em `past`).
 */
export function generateSlots(input: BulkInput, now: number = Date.now()): GenerateResult {
  const { from, to, windowStart, windowEnd, durationMin, gapMin, weekdays } = input;
  if (!isDay(from) || !isDay(to)) return { ok: false, error: "Datas inválidas." };
  if (to < from) return { ok: false, error: "A data final é anterior à inicial." };
  if (durationMin < 5 || durationMin > 480) return { ok: false, error: "Duração inválida." };
  if (gapMin < 0 || gapMin > 240) return { ok: false, error: "Intervalo inválido." };
  if (timeToMin(windowEnd) <= timeToMin(windowStart)) return { ok: false, error: "A hora de fim tem de ser depois da de início." };
  if (weekdays.length === 0) return { ok: false, error: "Escolhe pelo menos um dia da semana." };

  const spanDays = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 + 1;
  if (spanDays > MAX_RANGE_DAYS) return { ok: false, error: `Intervalo demasiado grande (máx. ${MAX_RANGE_DAYS} dias).` };

  const ranges: Range[] = [];
  let past = 0;
  let nonexistent = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!weekdays.includes(weekdayOf(d))) continue;
    const start0 = lisbonToDateStrict(d, windowStart);
    // fim da janela: se a hora local não existir, usa o instante que a precede
    const end0 = lisbonToDateStrict(d, windowEnd) ?? lisbonToDateStrict(d, minToTime(timeToMin(windowEnd) + 60));
    if (!start0 || !end0) {
      nonexistent++;
      continue;
    }
    const step = (durationMin + gapMin) * 60_000;
    for (let t = start0.getTime(); t + durationMin * 60_000 <= end0.getTime(); t += step) {
      if (t <= now) {
        past++;
        continue;
      }
      ranges.push({ start: new Date(t), end: new Date(t + durationMin * 60_000) });
    }
  }
  if (ranges.length > MAX_SLOTS_PER_REQUEST)
    return { ok: false, error: `Demasiados horários de uma só vez (${ranges.length}; máx. ${MAX_SLOTS_PER_REQUEST}).` };
  return { ok: true, ranges, past, nonexistent };
}

export type Existing = { start: Date; end: Date };

/**
 * Separa os candidatos em "novos" e "em conflito" (sobreposição com existentes OU
 * entre si — o primeiro ganha). Duplicados exatos contam como conflito.
 */
export function partitionConflicts(candidates: Range[], existing: Existing[]): { fresh: Range[]; conflicts: Range[]; duplicates: number } {
  const taken: Existing[] = [...existing].sort((a, b) => a.start.getTime() - b.start.getTime());
  const fresh: Range[] = [];
  const conflicts: Range[] = [];
  let duplicates = 0;
  const sorted = [...candidates].sort((a, b) => a.start.getTime() - b.start.getTime());
  for (const c of sorted) {
    const hit = taken.find((e) => overlaps(c.start.getTime(), c.end.getTime(), e.start.getTime(), e.end.getTime()));
    if (hit) {
      conflicts.push(c);
      if (hit.start.getTime() === c.start.getTime() && hit.end.getTime() === c.end.getTime()) duplicates++;
    } else {
      fresh.push(c);
      taken.push(c);
    }
  }
  return { fresh, conflicts, duplicates };
}

/**
 * Copia horários de uma semana para outra mantendo o dia da semana e a HORA LOCAL
 * (atravessa mudanças de hora sem deslocar a hora de parede). A duração em tempo real é mantida.
 * `weeksDelta` é o nº de semanas a avançar (>0).
 */
export function shiftSlotsByWeeks(slots: Range[], weeksDelta: number): { shifted: Range[]; nonexistent: number } {
  const shifted: Range[] = [];
  let nonexistent = 0;
  for (const s of slots) {
    const day = addDays(lisbonDayKey(s.start), weeksDelta * 7);
    const start = lisbonToDateStrict(day, lisbonTimeOfDay(s.start));
    if (!start) {
      nonexistent++;
      continue;
    }
    shifted.push({ start, end: new Date(start.getTime() + (s.end.getTime() - s.start.getTime())) });
  }
  return { shifted, nonexistent };
}
