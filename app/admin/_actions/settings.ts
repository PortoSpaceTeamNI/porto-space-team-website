"use server";

import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { MAX_HOME_PHOTOS, ORIGINAL_PHOTO } from "@/lib/home-photos";
import { refresh } from "@/lib/refresh";
import { guarded } from "../_lib/action";

const stats = z.object({
  founded: z.number().int().min(1900).max(2100),
  members: z.number().int().min(0).max(10000),
  projects: z.number().int().min(0).max(1000),
});
export type StatsInput = z.input<typeof stats>;

export async function saveStats(data: StatsInput) {
  return guarded("content:write", async () => {
    const value = stats.parse(data);
    await db
      .insert(schema.siteSetting)
      .values({ key: "stats", value })
      .onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    refresh(TAGS.settings);
  });
}

/** Abre/fecha as candidaturas no site (aplica-se já; candidaturas existentes não são afetadas). */
export async function setRecruitmentOpen(open: boolean) {
  return guarded("applications:write", async () => {
    const value = { open: z.boolean().parse(open) };
    await db
      .insert(schema.siteSetting)
      .values({ key: "recruitment", value })
      .onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    refresh(TAGS.settings);
  });
}

const photoUrl = z.string().refine((u) => {
  if (u === ORIGINAL_PHOTO) return true;
  try {
    const x = new URL(u);
    return x.protocol === "https:" && x.hostname.endsWith(".public.blob.vercel-storage.com") && !x.pathname.endsWith(".svg");
  } catch {
    return false;
  }
}, "Foto inválida: carrega-a pelo painel, em JPG, PNG, WebP ou AVIF");

const home = z.object({
  photos: z
    .array(
      z.object({
        url: photoUrl,
        badge: z
          .object({ pt: z.string().trim().max(60, "A etiqueta tem no máximo 60 letras"), en: z.string().trim().max(60, "A etiqueta tem no máximo 60 letras") })
          .refine((v) => !!v.pt === !!v.en, "Preenche a etiqueta da foto em português e em inglês")
          .nullable(),
      }),
    )
    .max(MAX_HOME_PHOTOS, `No máximo ${MAX_HOME_PHOTOS} fotos`)
    .refine((a) => new Set(a.map((p) => p.url)).size === a.length, "Há fotos repetidas"),
});
export type HomeInput = z.input<typeof home>;

/** Fotos do topo da home, por ordem. Uma fica fixa; várias vão passando. Lista vazia → foto original. */
export async function saveHomeSettings(data: HomeInput) {
  return guarded("content:write", async () => {
    const value = home.parse(data);
    await db.insert(schema.siteSetting).values({ key: "home", value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    refresh(TAGS.settings);
  });
}
