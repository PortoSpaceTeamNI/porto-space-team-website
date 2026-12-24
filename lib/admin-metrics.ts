import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export type Point = { label: string; value: number };

const TZ = "Europe/Lisbon";
const rowsOf = <T>(r: unknown): T[] => ((r as { rows?: T[] }).rows ?? (r as T[])) as T[];

const dayLabel = (d: Date) => d.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit", timeZone: TZ });
const dayKey = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: TZ }); // AAAA-MM-DD

/** Últimos `days` dias (hoje incluído), com zeros nos dias sem registos. */
function fillDays(found: Map<string, number>, days: number): Point[] {
  const out: Point[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    out.push({ label: dayLabel(d), value: found.get(dayKey(d)) ?? 0 });
  }
  return out;
}

async function dailyCounts(table: "application" | "contact", days: number): Promise<Point[]> {
  const r = await db.execute(
    sql`select to_char(created_at at time zone ${TZ}, 'YYYY-MM-DD') d, count(*)::int n from ${sql.raw(`"${table}"`)} where created_at > now() - ${`${days + 1} days`}::interval group by 1`,
  );
  return fillDays(new Map(rowsOf<{ d: string; n: number }>(r).map((x) => [x.d, x.n])), days);
}

export const applicationsPerDay = (days = 30) => dailyCounts("application", days);
export const contactsPerDay = (days = 30) => dailyCounts("contact", days);

/** Emails enviados com sucesso por dia (todos os tipos). */
export async function emailsPerDay(days = 14): Promise<Point[]> {
  const r = await db.execute(
    sql`select to_char(created_at at time zone ${TZ}, 'YYYY-MM-DD') d, count(*)::int n from email_log where status = 'sent' and created_at > now() - ${`${days + 1} days`}::interval group by 1`,
  );
  return fillDays(new Map(rowsOf<{ d: string; n: number }>(r).map((x) => [x.d, x.n])), days);
}

/** Subscritores da newsletter: total acumulado no fim de cada uma das últimas `weeks` semanas. */
export async function newsletterGrowth(weeks = 12): Promise<{ points: Point[]; active: number; new30: number; unsub30: number }> {
  const r = await db.execute(sql`
    select
      count(*) filter (where confirmed_at is not null and unsubscribed_at is null)::int active,
      count(*) filter (where confirmed_at is not null and subscribed_at > now() - interval '30 days')::int new30,
      count(*) filter (where unsubscribed_at > now() - interval '30 days')::int unsub30
    from newsletter_subscriber`);
  const [k] = rowsOf<{ active: number; new30: number; unsub30: number }>(r);
  const ends = Array.from({ length: weeks }, (_, i) => new Date(Date.now() - (weeks - 1 - i) * 7 * 86_400_000));
  const points: Point[] = [];
  for (const end of ends) {
    const q = await db.execute(
      sql`select count(*)::int n from newsletter_subscriber where confirmed_at is not null and subscribed_at <= ${end} and (unsubscribed_at is null or unsubscribed_at > ${end})`,
    );
    points.push({ label: dayLabel(end), value: rowsOf<{ n: number }>(q)[0]?.n ?? 0 });
  }
  return { points, ...k };
}

/** Funil das candidaturas ativas (por escolha de departamento). */
export async function applicationFunnel(): Promise<Point[]> {
  const r = await db.execute(sql`
    select c.status s, count(*)::int n
    from application_choice c join application a on a.id = c.application_id
    where a.archived_at is null group by 1`);
  const m = new Map(rowsOf<{ s: string; n: number }>(r).map((x) => [x.s, x.n]));
  return [
    ["new", "Novas"],
    ["reviewing", "A rever"],
    ["interview", "Entrevista"],
    ["accepted", "Aceites"],
    ["rejected", "Rejeitadas"],
  ].map(([k, label]) => ({ label, value: m.get(k) ?? 0 }));
}

export async function totals() {
  const r = await db.execute(sql`
    select
      (select count(*)::int from application) apps_total,
      (select count(*)::int from application where created_at > now() - interval '7 days') apps_7d,
      (select count(*)::int from contact where created_at > now() - interval '30 days') contacts_30d,
      (select count(*)::int from email_log where status = 'sent' and created_at > now() - interval '24 hours') emails_24h,
      (select count(*)::int from email_log where status = 'sent' and created_at > now() - interval '7 days') emails_7d,
      (select count(*)::int from inv_loan where returned_at is null) loans_open,
      (select count(*)::int from inv_loan where returned_at is null and due_at < now()) loans_late,
      (select count(*)::int from inv_movement where at > now() - interval '7 days') moves_7d,
      (select count(*)::int from team_member) team_total`);
  return rowsOf<Record<string, number>>(r)[0];
}
