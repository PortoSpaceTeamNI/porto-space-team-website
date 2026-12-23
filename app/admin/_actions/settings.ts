"use server";

import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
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

const home = z.object({
  heroImage: z
    .string()
    .url()
    .refine((u) => {
      try {
        const x = new URL(u);
        return x.protocol === "https:" && x.hostname.endsWith(".public.blob.vercel-storage.com");
      } catch {
        return false;
      }
    }, "Imagem inválida: carrega-a pelo painel")
    .nullable(),
  heroBadge: z
    .object({ pt: z.string().trim().max(60), en: z.string().trim().max(60) })
    .superRefine((v, ctx) => {
      if (v.pt && !v.en) ctx.addIssue({ code: "custom", path: ["en"], message: "Preenche a versão em inglês do selo" });
      else if (v.en && !v.pt) ctx.addIssue({ code: "custom", path: ["pt"], message: "Preenche a versão em português do selo" });
    })
    .nullable(),
});
export type HomeInput = z.input<typeof home>;

/** Foto e etiqueta do topo da home. */
export async function saveHomeSettings(data: HomeInput) {
  return guarded("content:write", async () => {
    const v = home.parse(data);
    const value = { heroImage: v.heroImage, heroBadge: v.heroBadge && (v.heroBadge.pt || v.heroBadge.en) ? v.heroBadge : null };
    await db.insert(schema.siteSetting).values({ key: "home", value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    refresh(TAGS.settings);
  });
}
