"use server";

import { count, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { SPONSOR_PRESETS } from "../(panel)/sponsors/presets";
import { dirSchema, guarded, idSchema, loc, locOpt, movePosition, nextPosition, optUrl } from "../_lib/action";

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

/** Mostra/esconde a secção de um tipo de patrocínio no site (o olho no admin). */
export async function setSponsorCategoryVisible(id: string, visible: boolean) {
  return guarded("sponsors:write", async () => {
    await db.update(schema.sponsorCategory).set({ visible: z.boolean().parse(visible) }).where(eq(schema.sponsorCategory.id, idSchema.parse(id)));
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
    if (n > 0) throw new z.ZodError([{ code: "custom", path: [], message: "A categoria ainda tem patrocinadores. Move-os ou apaga-os primeiro." }]);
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
});
export type SponsorInput = z.input<typeof sponsor>;

export async function saveSponsor(data: SponsorInput) {
  return guarded("sponsors:write", async () => {
    const { id, ...v } = sponsor.parse(data);
    if (id) await db.update(schema.sponsor).set(v).where(eq(schema.sponsor.id, id));
    else {
      await db
        .insert(schema.sponsor)
        .values({ ...v, position: await nextPosition(schema.sponsor, eq(schema.sponsor.categoryId, v.categoryId)) });
    }
    refresh(TAGS.sponsors);
  });
}

export async function moveSponsor(id: string, dir: "up" | "down") {
  return guarded("sponsors:write", async () => {
    idSchema.parse(id);
    const [row] = await db.select({ c: schema.sponsor.categoryId }).from(schema.sponsor).where(eq(schema.sponsor.id, id));
    if (!row) return;
    await movePosition(schema.sponsor, id, dirSchema.parse(dir), eq(schema.sponsor.categoryId, row.c));
    refresh(TAGS.sponsors);
  });
}

export async function deleteSponsor(id: string) {
  return guarded("sponsors:write", async () => {
    await db.delete(schema.sponsor).where(eq(schema.sponsor.id, idSchema.parse(id)));
    refresh(TAGS.sponsors);
  });
}

/** Cria os tipos recomendados que ainda não existam (comparação pelo nome PT). */
export async function createRecommendedCategories() {
  return guarded("sponsors:write", async () => {
    const existing = await db.select().from(schema.sponsorCategory);
    const names = new Set(existing.map((c) => c.name.pt.trim().toLowerCase()));
    let pos = await nextPosition(schema.sponsorCategory);
    const rows = SPONSOR_PRESETS.filter((p) => !names.has(p.name.pt.toLowerCase())).map((p) => ({
      name: { ...p.name },
      tier: p.tier,
      position: pos++,
    }));
    if (rows.length) await db.insert(schema.sponsorCategory).values(rows);
    refresh(TAGS.sponsors);
    return { created: rows.length };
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

/** Grava a ordem dos patrocinadores dentro de um tipo (lista completa de ids desse tipo). */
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
