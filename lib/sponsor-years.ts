import "server-only";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export const SPONSOR_YEARS_KEY = "sponsor_years";
export type SponsorYears = { years: string[]; active: string };

/** Ano letivo em curso (começa em setembro), ex.: "2026/27". */
export function academicYear(d = new Date()) {
  const s = d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1;
  return `${s}/${String(s + 1).slice(2)}`;
}

/**
 * Anos letivos dos patrocinadores (do mais recente para o mais antigo) e qual está à mostra no site.
 * O ano à mostra é escolhido no admin (a estrela): não muda sozinho em setembro, para o site não ficar vazio.
 */
export async function getSponsorYears(): Promise<SponsorYears> {
  const [[row], used] = await Promise.all([
    db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, SPONSOR_YEARS_KEY)).limit(1),
    db.selectDistinct({ year: schema.sponsor.year }).from(schema.sponsor).orderBy(desc(schema.sponsor.year)),
  ]);
  const v = (row?.value ?? {}) as Partial<SponsorYears>;
  const active = v.active ?? used[0]?.year ?? academicYear();
  const years = Array.from(new Set([...(v.years ?? []), ...used.map((u) => u.year), active])).sort().reverse();
  return { years, active };
}
