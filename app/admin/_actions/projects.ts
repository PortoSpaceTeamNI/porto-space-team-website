"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { dirSchema, guarded, idSchema, loc, locOpt, movePosition, nextPosition, optUrl } from "../_lib/action";

const input = z.object({
  id: idSchema.optional(),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug inválido (minúsculas, números e hífenes)"),
  name: z.string().trim().min(1, "Indica o nome"),
  tagline: loc,
  description: loc,
  coverUrl: optUrl,
  logoUrl: optUrl,
  stats: z.array(z.object({ value: z.string().trim().min(1, "Estatística sem valor"), label: loc })),
  gallery: z.array(z.object({ url: z.string().trim().min(1, "Item da galeria sem URL"), type: z.enum(["image", "video"]), alt: locOpt, caption: locOpt.optional(), subcaption: locOpt.optional() })),
  visible: z.boolean(),
});
export type ProjectInput = z.input<typeof input>;

export async function saveProject(data: ProjectInput) {
  return guarded<{ slug: string }>("projects:write", async () => {
    const { id, ...v } = input.parse(data);
    if (id) await db.update(schema.project).set(v).where(eq(schema.project.id, id));
    else await db.insert(schema.project).values({ ...v, position: await nextPosition(schema.project) });
    refresh(TAGS.projects);
    return { slug: v.slug };
  });
}

export async function moveProject(id: string, dir: "up" | "down") {
  return guarded("projects:write", async () => {
    await movePosition(schema.project, idSchema.parse(id), dirSchema.parse(dir));
    refresh(TAGS.projects);
  });
}

export async function setProjectVisible(id: string, visible: boolean) {
  return guarded("projects:write", async () => {
    await db.update(schema.project).set({ visible }).where(eq(schema.project.id, idSchema.parse(id)));
    refresh(TAGS.projects);
  });
}

export async function deleteProject(id: string) {
  return guarded("projects:write", async () => {
    await db.delete(schema.project).where(eq(schema.project.id, idSchema.parse(id)));
    refresh(TAGS.projects);
  });
}

const blobUrl = z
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
const sectionsInput = z.object({
  slug: z.string().min(1).max(80),
  hero: z.object({ url: blobUrl, alt: locOpt }).nullable(),
  teams: z
    .array(z.object({ name: loc, code: z.string().trim().max(10).optional(), text: loc, bullets: z.array(loc).max(20), images: z.array(blobUrl).max(12) }))
    .max(30),
  upcoming: z.object({ title: loc, eyebrow: locOpt, body: loc, image: blobUrl.nullable(), alt: locOpt }).nullable(),
});
export type SectionsInput = z.input<typeof sectionsInput>;

/** Secções “As nossas equipas” e “Em construção” da página de um projeto (site_setting "project_sections"). */
export async function saveProjectSections(data: SectionsInput) {
  return guarded("projects:write", async () => {
    const { slug, ...v } = sectionsInput.parse(data);
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, "project_sections")).limit(1);
    const all = { ...((row?.value ?? {}) as Record<string, unknown>) };
    const clean = {
      ...(v.hero ? { hero: v.hero } : {}),
      teams: v.teams,
      ...(v.upcoming ? { upcoming: { ...v.upcoming, image: v.upcoming.image ?? undefined } } : {}),
    };
    all[slug] = clean;
    await db.insert(schema.siteSetting).values({ key: "project_sections", value: all }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value: all } });
    refresh(TAGS.projects);
  });
}
