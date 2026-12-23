"use server";

import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { CONTENT_KEY } from "@/lib/site-content";
import { flatten, pageBySlug, type FlatMessages } from "@/lib/site-content-pages";
import { guarded } from "../_lib/action";

/** Mensagens originais (ficheiros JSON) de uma página, achatadas, por língua. */
export async function loadDefaults(slug: string): Promise<{ pt: FlatMessages; en: FlatMessages } | null> {
  const page = pageBySlug(slug);
  if (!page) return null;
  const pick = async (locale: "pt" | "en") => {
    const mod = (await import(`../../../messages/${locale}/${page.ns}.json`)).default;
    const flat = flatten(mod);
    if (!page.prefix) return flat;
    return Object.fromEntries(Object.entries(flat).filter(([k]) => k.startsWith(`${page.prefix}.`)));
  };
  return { pt: await pick("pt"), en: await pick("en") };
}

const input = z.object({
  page: z.string().min(1).max(40),
  values: z.record(z.string(), z.object({ pt: z.string().max(8000), en: z.string().max(8000) })),
});
export type ContentInput = z.input<typeof input>;

/** Guarda os textos de uma página. Só ficam guardados os que diferem do original. */
export async function saveContent(data: ContentInput) {
  return guarded("content:write", async () => {
    const v = input.parse(data);
    const page = pageBySlug(v.page);
    const defaults = await loadDefaults(v.page);
    if (!page || !defaults) throw new z.ZodError([{ code: "custom", path: [], message: "Página desconhecida" }]);
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, CONTENT_KEY)).limit(1);
    const current = (row?.value ?? {}) as { pt?: FlatMessages; en?: FlatMessages };
    const next = { pt: { ...(current.pt ?? {}) }, en: { ...(current.en ?? {}) } };
    const own = (path: string) => `${page.ns}.${path}`;
    for (const [path, val] of Object.entries(v.values)) {
      if (!(path in defaults.pt)) continue; // só chaves que existem nesta página
      for (const loc of ["pt", "en"] as const) {
        const text = val[loc].replace(/\r\n/g, "\n");
        if (text.trim() === "") throw new z.ZodError([{ code: "custom", path: [], message: loc === "en" ? `Falta a versão em inglês (${path}). Para voltar ao texto original usa “Repor”.` : `Falta a versão em português (${path}). Para voltar ao texto original usa “Repor”.` }]);
        if (text === defaults[loc][path]) delete next[loc][own(path)];
        else next[loc][own(path)] = text;
      }
    }
    await db.insert(schema.siteSetting).values({ key: CONTENT_KEY, value: next }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value: next } });
    refresh(TAGS.settings);
  });
}

const url = z.string().trim().url().max(500).refine((u) => /^https?:\/\//.test(u), "Ligação inválida");
const blob = z
  .string()
  .url()
  .refine((u) => {
    try {
      const x = new URL(u);
      return x.protocol === "https:" && x.hostname.endsWith(".public.blob.vercel-storage.com");
    } catch {
      return false;
    }
  }, "Imagem inválida: carrega-a pelo painel");
const brand = z.object({
  logo: blob.nullable(),
  aboutPhoto: blob.nullable(),
  aboutBanner: blob.nullable().optional().transform((v) => v ?? null),
  email: z.string().trim().toLowerCase().email("Email inválido").max(120),
  instagram: url,
  facebook: url,
  linkedin: url,
  maps: url,
});
export type BrandInput = z.input<typeof brand>;

/** Logótipo, foto da equipa, email de contacto e redes. */
export async function saveBrand(data: BrandInput) {
  return guarded("content:write", async () => {
    const value = brand.parse(data);
    await db.insert(schema.siteSetting).values({ key: "brand", value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    refresh(TAGS.settings);
  });
}
