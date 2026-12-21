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
  return guarded<{ slug: string }>("content:write", async () => {
    const { id, ...v } = input.parse(data);
    if (id) await db.update(schema.project).set(v).where(eq(schema.project.id, id));
    else await db.insert(schema.project).values({ ...v, position: await nextPosition(schema.project) });
    refresh(TAGS.projects);
    return { slug: v.slug };
  });
}

export async function moveProject(id: string, dir: "up" | "down") {
  return guarded("content:write", async () => {
    await movePosition(schema.project, idSchema.parse(id), dirSchema.parse(dir));
    refresh(TAGS.projects);
  });
}

export async function setProjectVisible(id: string, visible: boolean) {
  return guarded("content:write", async () => {
    await db.update(schema.project).set({ visible }).where(eq(schema.project.id, idSchema.parse(id)));
    refresh(TAGS.projects);
  });
}

export async function deleteProject(id: string) {
  return guarded("content:write", async () => {
    await db.delete(schema.project).where(eq(schema.project.id, idSchema.parse(id)));
    refresh(TAGS.projects);
  });
}
