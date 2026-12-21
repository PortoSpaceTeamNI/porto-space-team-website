/**
 * Conversões de hora de Lisboa (Europe/Lisbon) ↔ UTC, sem dependências e sem
 * `server-only` (usado no servidor e no cliente).
 *
 * Regras de DST (UE: último domingo de março / outubro, às 01:00 UTC):
 *  - Primavera (ex.: 2027-03-28): 01:00 → 02:00 local. As horas locais 01:00–01:59 NÃO existem.
 *  - Outono   (ex.: 2027-10-31): 02:00 → 01:00 local. As horas locais 01:00–01:59 existem DUAS vezes.
 */
export const TIMEZONE = "Europe/Lisbon";

const MIN = 60_000;
const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TIMEZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Offset (ms) de Lisboa em relação a UTC no instante `ts` (0 no inverno, +1h no verão). */
export function lisbonOffsetMs(ts: number): number {
  const parts = fmt.formatToParts(new Date(ts));
  const g = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  return Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second")) - Math.floor(ts / 1000) * 1000;
}

function parts(day: string, time: string) {
  const [y, m, d] = day.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  return Date.UTC(y, m - 1, d, h, mi);
}

/**
 * Hora de parede de Lisboa → instante UTC.
 * - Hora ambígua (repetida no outono): devolve a PRIMEIRA ocorrência (verão, WEST).
 * - Hora inexistente (salto da primavera): devolve `null`.
 */
export function lisbonToDateStrict(day: string, time: string): Date | null {
  const wall = parts(day, time);
  const candidates: number[] = [];
  for (const off of [60 * MIN, 0]) {
    const ts = wall - off;
    if (lisbonOffsetMs(ts) === off) candidates.push(ts);
  }
  return candidates.length ? new Date(candidates[0]) : null;
}

/**
 * Como `lisbonToDateStrict`, mas uma hora inexistente avança para depois do salto
 * (01:30 inexistente → 02:30 WEST), em vez de falhar.
 */
export function lisbonToDate(day: string, time: string): Date {
  const strict = lisbonToDateStrict(day, time);
  if (strict) return strict;
  return new Date(parts(day, time)); // 01:30 "WET" = 02:30 WEST
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" do dia em Lisboa em que cai o instante. */
export function lisbonDayKey(d: Date | string | number): string {
  const ts = new Date(d).getTime();
  const local = new Date(ts + lisbonOffsetMs(ts));
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
}

/** "HH:MM" em Lisboa. */
export function lisbonTimeOfDay(d: Date | string | number): string {
  const ts = new Date(d).getTime();
  const local = new Date(ts + lisbonOffsetMs(ts));
  return `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
}

/** Minutos desde a meia-noite local (hora de parede) de um instante. */
export function lisbonMinutesOfDay(d: Date | string | number): number {
  const [h, m] = lisbonTimeOfDay(d).split(":").map(Number);
  return h * 60 + m;
}

/** Dia da semana (0=domingo) de "YYYY-MM-DD". */
export function weekdayOf(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Segunda-feira da semana (ISO) que contém o dia. */
export function mondayOf(day: string): string {
  const wd = weekdayOf(day);
  return addDays(day, wd === 0 ? -6 : 1 - wd);
}

/** Hoje (em Lisboa) como "YYYY-MM-DD". */
export function lisbonToday(now: number = Date.now()): string {
  return lisbonDayKey(now);
}

export const isDay = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));

export const timeToMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const minToTime = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
