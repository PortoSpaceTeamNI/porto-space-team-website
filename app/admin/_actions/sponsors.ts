"use server";

import { count, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { dirSchema, guarded, idSchema, loc, locOpt, movePosition, nextPosition, optUrl } from "../_lib/action";

const category = z.object({
  id: idSchema.optional(),
  name: loc,
  tier: z.number().int().min(1).max(9),
});
export type SponsorCategoryInput = z.input<typeof category>;

export async function saveSponsorCategory(data: SponsorCategoryInput) {
  return guarded("content:write", async () => {
    const { id, ...v } = category.parse(data);
    if (id) await db.update(schema.sponsorCategory).set(v).where(eq(schema.sponsorCategory.id, id));
    else await db.insert(schema.sponsorCategory).values({ ...v, position: await nextPosition(schema.sponsorCategory) });
    refresh(TAGS.sponsors);
  });
}

export async function moveSponsorCategory(id: string, dir: "up" | "down") {
  return guarded("content:write", async () => {
    await movePosition(schema.sponsorCategory, idSchema.parse(id), dirSchema.parse(dir));
    refresh(TAGS.sponsors);
  });
}

export async function deleteSponsorCategory(id: string) {
  return guarded("content:write", async () => {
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
  url: optUrl,
  logoLight: z.string().min(1, "Carrega o logótipo"),
  logoDark: optUrl,
  description: locOpt.nullable().optional().transform((d) => (d && (d.en || d.pt) ? d : null)),
  visible: z.boolean(),
});
export type SponsorInput = z.input<typeof sponsor>;

export async function saveSponsor(data: SponsorInput) {
  return guarded("content:write", async () => {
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
  return guarded("content:write", async () => {
    idSchema.parse(id);
    const [row] = await db.select({ c: schema.sponsor.categoryId }).from(schema.sponsor).where(eq(schema.sponsor.id, id));
    if (!row) return;
    await movePosition(schema.sponsor, id, dirSchema.parse(dir), eq(schema.sponsor.categoryId, row.c));
    refresh(TAGS.sponsors);
  });
}

export async function deleteSponsor(id: string) {
  return guarded("content:write", async () => {
    await db.delete(schema.sponsor).where(eq(schema.sponsor.id, idSchema.parse(id)));
    refresh(TAGS.sponsors);
  });
}
