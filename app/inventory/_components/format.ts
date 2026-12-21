const TZ = "Europe/Lisbon";
const d = (v: Date | string | null | undefined) => (v == null ? null : v instanceof Date ? v : new Date(v));

/** 21/12/2026 (hora de Lisboa). Aceita Date ou ISO; "" se vazio. */
export function fmtDate(v: Date | string | null | undefined): string {
  const x = d(v);
  return x ? new Intl.DateTimeFormat("pt-PT", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }).format(x) : "";
}

export function fmtDateTime(v: Date | string | null | undefined): string {
  const x = d(v);
  return x
    ? new Intl.DateTimeFormat("pt-PT", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }).format(x)
    : "";
}

/** "há 3 min", "há 2 dias" — para listas de movimentos. */
export function fmtAgo(v: Date | string | null | undefined, now = Date.now()): string {
  const x = d(v);
  if (!x) return "";
  const s = Math.max(0, Math.round((now - x.getTime()) / 1000));
  if (s < 60) return "agora mesmo";
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `há ${h} h`;
  const days = Math.round(h / 24);
  if (days < 30) return `há ${days} ${days === 1 ? "dia" : "dias"}`;
  return fmtDate(x);
}

/** "YYYY-MM-DD" de hoje + n dias, em Lisboa (para <input type="date"> e prazos). */
export function dayInLisbon(plusDays = 0): string {
  const t = new Date(Date.now() + plusDays * 86_400_000);
  return new Intl.DateTimeFormat("sv-SE", { timeZone: TZ }).format(t);
}
