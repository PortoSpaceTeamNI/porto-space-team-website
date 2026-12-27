"use server";

import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { SPONSOR_YEARS_KEY, getSponsorYears, type SponsorYears } from "@/lib/sponsor-years";
import { dirSchema, guarded, idSchema, loc, locOpt, movePosition, nextPosition, optUrl } from "../_lib/action";

const fail = (message: string) => new z.ZodError([{ code: "custom", path: [], message }]);

const category = z.object({
  id: idSchema.optional(),
  name: loc,
  tier: z.number().int().min(1).max(4, "O tamanho vai de 1 a 4"),
});
export type SponsorCategoryInput = z.input<typeof category>;

export async function saveSponsorCategory(data: SponsorCategoryInput) {
  return guarded("sponsors:write", async () => {
    const { id, ...v } = category.parse(data);
    if (id) await db.update(schema.sponsorCategory).set(v).where(eq(schema.sponsorCategory.id, id));
    else await db.insert(schema.sponsorCategory).values({ ...v, position: await nextPosition(schema.sponsorCategory) });
    refresh(TAGS.sponsors);
  });
}

/** Usa ou não um tipo de patrocínio num ano letivo (o olho no admin). Omitir o ano = o que está à mostra no site. */
export async function setSponsorCategoryVisible(id: string, visible: boolean, year?: string) {
  return guarded("sponsors:write", async () => {
    const { years, active } = await getSponsorYears();
    const y = z.string().optional().parse(year) ?? active;
    if (!years.includes(y)) throw fail("Esse ano letivo não existe.");
    const col = schema.sponsorCategory.hiddenYears;
    const cleared = sql`array_remove(${col}, ${y})`;
    await db
      .update(schema.sponsorCategory)
      .set({ hiddenYears: z.boolean().parse(visible) ? cleared : sql`array_append(${cleared}, ${y})` })
      .where(eq(schema.sponsorCategory.id, idSchema.parse(id)));
    refresh(TAGS.sponsors);
  });
}

export async function moveSponsorCategory(id: string, dir: "up" | "down") {
  return guarded("sponsors:write", async () => {
    await movePosition(schema.sponsorCategory, idSchema.parse(id), dirSchema.parse(dir));
    refresh(TAGS.sponsors);
  });
}

export async function deleteSponsorCategory(id: string) {
  return guarded("sponsors:write", async () => {
    idSchema.parse(id);
    const [{ n }] = await db.select({ n: count() }).from(schema.sponsor).where(eq(schema.sponsor.categoryId, id));
    if (n > 0) throw new z.ZodError([{ code: "custom", path: [], message: "Este tipo ainda tem patrocinadores (vê também os outros anos letivos). Move-os ou apaga-os primeiro." }]);
    await db.delete(schema.sponsorCategory).where(eq(schema.sponsorCategory.id, id));
    refresh(TAGS.sponsors);
  });
}

const sponsor = z.object({
  id: idSchema.optional(),
  categoryId: idSchema,
  name: z.string().trim().min(1, "Indica o nome"),
  url: optUrl.refine((u) => u === null || /^https?:\/\/[^\s]+\.[^\s]+$/i.test(u), "O link tem de começar por http:// ou https://"),
  logoLight: z.string().min(1, "Carrega o logótipo"),
  logoDark: optUrl,
  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),
  visible: z.boolean(),
  showOnHome: z.boolean().default(false),
  /** Ano letivo ("2026/27"). Omitir: ao criar usa o que está à mostra no site; ao editar não muda. */
  year: z.string().optional(),
});
export type SponsorInput = z.input<typeof sponsor>;

export async function saveSponsor(data: SponsorInput) {
  return guarded("sponsors:write", async () => {
    const { id, ...v } = sponsor.parse(data);
    const { years, active } = await getSponsorYears();
    if (v.year && !years.includes(v.year)) throw fail("Esse ano letivo não existe. Adiciona-o primeiro.");
    if (id) {
      const [cur] = await db.select().from(schema.sponsor).where(eq(schema.sponsor.id, id)).limit(1);
      if (!cur) throw fail("Este patrocinador já não existe. Recarrega a página.");
      const year = v.year ?? cur.year;
      // ao mudar de tipo ou de ano, entra no fim da nova lista
      const moved = cur.categoryId !== v.categoryId || cur.year !== year;
      const position = moved ? await nextPosition(schema.sponsor, and(eq(schema.sponsor.categoryId, v.categoryId), eq(schema.sponsor.year, year))) : cur.position;
      await db.update(schema.sponsor).set({ ...v, position }).where(eq(schema.sponsor.id, id));
    } else {
      const year = v.year ?? active;
      const position = await nextPosition(schema.sponsor, and(eq(schema.sponsor.categoryId, v.categoryId), eq(schema.sponsor.year, year)));
      await db.insert(schema.sponsor).values({ ...v, year, position });
    }
    refresh(TAGS.sponsors);
  });
}

/** Troca o tipo de um patrocinador (ex.: de Gold para Diamond), só no ano letivo dele. Entra no fim do novo tipo. */
export async function setSponsorCategory(id: string, categoryId: string) {
  return guarded("sponsors:write", async () => {
    const cat = idSchema.parse(categoryId);
    const [cur] = await db.select().from(schema.sponsor).where(eq(schema.sponsor.id, idSchema.parse(id))).limit(1);
    const [target] = await db.select().from(schema.sponsorCategory).where(eq(schema.sponsorCategory.id, cat)).limit(1);
    if (!cur || !target) throw fail("O patrocinador ou o tipo já não existe. Recarrega a página.");
    if (cur.categoryId === cat) return;
    const position = await nextPosition(schema.sponsor, and(eq(schema.sponsor.categoryId, cat), eq(schema.sponsor.year, cur.year)));
    await db.update(schema.sponsor).set({ categoryId: cat, position }).where(eq(schema.sponsor.id, cur.id));
    // um tipo que recebe um patrocinador passa a usar-se nesse ano
    if (target.hiddenYears.includes(cur.year)) {
      await db.update(schema.sponsorCategory).set({ hiddenYears: target.hiddenYears.filter((y) => y !== cur.year) }).where(eq(schema.sponsorCategory.id, cat));
    }
    refresh(TAGS.sponsors);
  });
}

export async function moveSponsor(id: string, dir: "up" | "down") {
  return guarded("sponsors:write", async () => {
    idSchema.parse(id);
    const [row] = await db.select({ c: schema.sponsor.categoryId, y: schema.sponsor.year }).from(schema.sponsor).where(eq(schema.sponsor.id, id));
    if (!row) return;
    await movePosition(schema.sponsor, id, dirSchema.parse(dir), and(eq(schema.sponsor.categoryId, row.c), eq(schema.sponsor.year, row.y)));
    refresh(TAGS.sponsors);
  });
}

export async function deleteSponsor(id: string) {
  return guarded("sponsors:write", async () => {
    await db.delete(schema.sponsor).where(eq(schema.sponsor.id, idSchema.parse(id)));
    refresh(TAGS.sponsors);
  });
}

const reorderIds = z.array(idSchema).max(500).refine((a) => new Set(a).size === a.length, "Lista com itens repetidos");

/** Grava a nova ordem dos tipos de patrocínio (lista completa de ids). */
export async function reorderSponsorCategories(ids: string[]) {
  return guarded("sponsors:write", async () => {
    const list = reorderIds.parse(ids);
    const rows = await db.select({ id: schema.sponsorCategory.id }).from(schema.sponsorCategory).where(inArray(schema.sponsorCategory.id, list));
    if (rows.length !== list.length) throw new z.ZodError([{ code: "custom", path: [], message: "Algum tipo já não existe. Recarrega a página." }]);
    await Promise.all(list.map((id, i) => db.update(schema.sponsorCategory).set({ position: i }).where(eq(schema.sponsorCategory.id, id))));
    refresh(TAGS.sponsors);
  });
}

/** Grava a ordem dos patrocinadores dentro de um tipo (ids desse tipo, de um só ano letivo). */
export async function reorderSponsors(categoryId: string, ids: string[]) {
  return guarded("sponsors:write", async () => {
    const cat = idSchema.parse(categoryId);
    const list = reorderIds.parse(ids);
    const rows = await db
      .select({ id: schema.sponsor.id })
      .from(schema.sponsor)
      .where(eq(schema.sponsor.categoryId, cat));
    const valid = new Set(rows.map((r) => r.id));
    if (list.some((id) => !valid.has(id))) throw new z.ZodError([{ code: "custom", path: [], message: "Algum patrocinador mudou de tipo. Recarrega a página." }]);
    await Promise.all(list.map((id, i) => db.update(schema.sponsor).set({ position: i }).where(eq(schema.sponsor.id, id))));
    refresh(TAGS.sponsors);
  });
}

const flags = z.object({ visible: z.boolean().optional(), showOnHome: z.boolean().optional() });

/** Liga/desliga "visível" e "mostrar na página inicial" sem abrir o formulário. */
export async function setSponsorFlags(id: string, data: { visible?: boolean; showOnHome?: boolean }) {
  return guarded("sponsors:write", async () => {
    const v = flags.parse(data);
    if (v.visible === undefined && v.showOnHome === undefined) return;
    await db.update(schema.sponsor).set(v).where(eq(schema.sponsor.id, idSchema.parse(id)));
    refresh(TAGS.sponsors);
  });
}

/* ------------------------------ Anos letivos ------------------------------ */

async function writeYears(value: SponsorYears) {
  await db.insert(schema.siteSetting).values({ key: SPONSOR_YEARS_KEY, value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
}

const copyOf = ({ categoryId, name, url, logoLight, logoDark, description, visible, showOnHome }: typeof schema.sponsor.$inferSelect, year: string, position: number) => ({
  categoryId, name, url, logoLight, logoDark, description, visible, showOnHome, year, position,
});
const sameName = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Copia patrocinadores de um ano letivo para outro que já existe. Os que já lá estão (mesmo nome) são ignorados; o ano de origem não muda. */
export async function copySponsors(from: string, to: string, ids: string[]) {
  return guarded("sponsors:write", async () => {
    const list = reorderIds.min(1, "Escolhe pelo menos um patrocinador").parse(ids);
    const { years } = await getSponsorYears();
    if (from === to || !years.includes(from) || !years.includes(to)) throw fail("Escolhe dois anos letivos diferentes que existam.");
    const rows = await db.select().from(schema.sponsor).where(inArray(schema.sponsor.year, [from, to])).orderBy(asc(schema.sponsor.position));
    const target = rows.filter((r) => r.year === to);
    const have = new Set(target.map((r) => sameName(r.name)));
    const next = new Map<string, number>();
    for (const r of target) next.set(r.categoryId, Math.max(next.get(r.categoryId) ?? 0, r.position + 1));
    const values = rows
      .filter((r) => r.year === from && list.includes(r.id) && !have.has(sameName(r.name)))
      .map((r) => {
        const position = next.get(r.categoryId) ?? 0;
        next.set(r.categoryId, position + 1);
        return copyOf(r, to, position);
      });
    if (values.length) {
      await db.insert(schema.sponsor).values(values);
      // um tipo que recebeu patrocinadores passa a usar-se nesse ano
      const cats = Array.from(new Set(values.map((v) => v.categoryId)));
      await db.update(schema.sponsorCategory).set({ hiddenYears: sql`array_remove(${schema.sponsorCategory.hiddenYears}, ${to})` }).where(inArray(schema.sponsorCategory.id, cats));
    }
    refresh(TAGS.sponsors);
    return { copied: values.length, skipped: list.length - values.length };
  });
}

/** Cria um ano letivo de patrocinadores (start = ano em que começa), vazio ou com uma cópia dos de outro ano. Não muda o que está no site. */
export async function addSponsorYear(start: number, copyFrom?: string | null) {
  return guarded("sponsors:write", async () => {
    const y = z.number().int().min(2015, "Ano inválido").max(2100, "Ano inválido").parse(start);
    const key = `${y}/${String(y + 1).slice(2)}`;
    const cur = await getSponsorYears();
    if (cur.years.includes(key)) throw fail(`O ano letivo ${key} já existe.`);
    if (copyFrom && !cur.years.includes(copyFrom)) throw fail("O ano a copiar não existe.");
    await writeYears({ years: [...cur.years, key].sort(), active: cur.active });
    let copied = 0;
    if (copyFrom) {
      const col = schema.sponsorCategory.hiddenYears;
      // os tipos que esse ano não usa também ficam de fora no ano novo
      await db.update(schema.sponsorCategory).set({ hiddenYears: sql`array_append(array_remove(${col}, ${key}), ${key})` }).where(sql`${copyFrom} = any(${col})`);
      const rows = await db.select().from(schema.sponsor).where(eq(schema.sponsor.year, copyFrom)).orderBy(asc(schema.sponsor.position));
      if (rows.length) {
        await db.insert(schema.sponsor).values(
          rows.map((r) => copyOf(r, key, r.position)),
        );
      }
      copied = rows.length;
    }
    refresh(TAGS.sponsors);
    return { year: key, copied };
  });
}

/** Escolhe o ano letivo cujos patrocinadores aparecem no site (a estrela no admin). */
export async function setActiveSponsorYear(year: string) {
  return guarded("sponsors:write", async () => {
    const cur = await getSponsorYears();
    if (!cur.years.includes(z.string().parse(year))) throw fail("Esse ano letivo não existe.");
    await writeYears({ years: cur.years, active: year });
    refresh(TAGS.sponsors);
  });
}

/**
 * Apaga um ano letivo. Nunca o que está à mostra no site. Se tiver patrocinadores, só com `deleteSponsors` (a pessoa confirmou que os quer perder).
 * Os ficheiros dos logótipos ficam: podem estar a ser usados noutros anos.
 */
export async function removeSponsorYear(year: string, deleteSponsors = false) {
  return guarded("sponsors:write", async () => {
    const cur = await getSponsorYears();
    if (!cur.years.includes(z.string().parse(year))) throw fail("Esse ano letivo já não existe.");
    if (cur.active === year) throw fail("Este ano está à mostra no site. Escolhe outro com a estrela primeiro.");
    const [{ n }] = await db.select({ n: count() }).from(schema.sponsor).where(eq(schema.sponsor.year, year));
    if (n > 0 && z.boolean().parse(deleteSponsors) !== true) throw fail(`Este ano tem ${n} patrocinadores. Confirma que os queres apagar.`);
    if (n > 0) await db.delete(schema.sponsor).where(eq(schema.sponsor.year, year));
    await writeYears({ years: cur.years.filter((y) => y !== year), active: cur.active });
    await db.update(schema.sponsorCategory).set({ hiddenYears: sql`array_remove(${schema.sponsorCategory.hiddenYears}, ${year})` });
    refresh(TAGS.sponsors);
  });
}
