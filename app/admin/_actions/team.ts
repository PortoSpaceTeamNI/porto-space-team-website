"use server";

import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { dirSchema, guarded, idSchema, loc, movePosition, nextPosition, optUrl } from "../_lib/action";

const input = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, "Indica o nome"),
  role: loc,
  departmentId: idSchema.nullable().optional().transform((v) => v ?? null),
  photoUrl: optUrl,
  linkedin: optUrl,
  year: optUrl,
  visible: z.boolean(),
});
export type TeamInput = z.input<typeof input>;

export async function saveTeamMember(data: TeamInput) {
  return guarded("content:write", async () => {
    const { id, ...v } = input.parse(data);
    if (id) await db.update(schema.teamMember).set(v).where(eq(schema.teamMember.id, id));
    else await db.insert(schema.teamMember).values({ ...v, position: await nextPosition(schema.teamMember) });
    refresh(TAGS.team);
  });
}

export async function moveTeamMember(id: string, dir: "up" | "down") {
  return guarded("content:write", async () => {
    await movePosition(schema.teamMember, idSchema.parse(id), dirSchema.parse(dir));
    refresh(TAGS.team);
  });
}

/** Guarda a ordem completa da equipa de uma só vez. */
export async function reorderTeam(ids: string[]) {
  return guarded("content:write", async () => {
    const list = z.array(idSchema).max(1000).parse(ids);
    await Promise.all(list.map((id, i) => db.update(schema.teamMember).set({ position: i }).where(eq(schema.teamMember.id, id))));
    refresh(TAGS.team);
  });
}

/** Mostra/esconde vários membros no site. */
export async function setTeamVisibility(ids: string[], visible: boolean) {
  return guarded("content:write", async () => {
    const list = z.array(idSchema).min(1).max(1000).parse(ids);
    await db.update(schema.teamMember).set({ visible: z.boolean().parse(visible) }).where(inArray(schema.teamMember.id, list));
    refresh(TAGS.team);
  });
}

export async function deleteTeamMember(id: string) {
  return guarded("content:write", async () => {
    await db.delete(schema.teamMember).where(eq(schema.teamMember.id, idSchema.parse(id)));
    refresh(TAGS.team);
  });
}

const importRow = z.object({
  name: z.string().trim().min(1).max(120),
  rolePt: z.string().trim().max(160),
  roleEn: z.string().trim().max(160),
  department: z.string().trim().max(120),
  year: z.string().trim().max(20),
  linkedin: z.string().trim().max(300),
  visible: z.boolean(),
});
export type TeamImportRow = z.input<typeof importRow>;

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Importa vários membros de uma vez (linhas já lidas do Excel no browser). */
export async function importTeamMembers(rows: TeamImportRow[]) {
  return guarded("content:write", async () => {
    const list = z.array(importRow).min(1, "O ficheiro não tem linhas").max(500, "Máximo de 500 linhas por importação").parse(rows);
    const depts = await db.select({ id: schema.department.id, name: schema.department.name, slug: schema.department.slug, code: schema.department.code }).from(schema.department);
    const findDept = (q: string) => {
      const n = norm(q);
      if (!n) return null;
      return depts.find((d) => [d.name.pt, d.name.en, d.slug, d.code].some((x) => norm(x) === n))?.id ?? null;
    };
    const existing = await db.select({ name: schema.teamMember.name, year: schema.teamMember.year }).from(schema.teamMember);
    const seen = new Set(existing.map((m) => `${norm(m.name)}|${m.year ?? ""}`));
    let pos = await nextPosition(schema.teamMember);
    const values: (typeof schema.teamMember.$inferInsert)[] = [];
    let skipped = 0;
    let unknownDept = 0;
    for (const r of list) {
      const key = `${norm(r.name)}|${r.year}`;
      if (seen.has(key)) {
        skipped++;
        continue;
      }
      seen.add(key);
      const departmentId = findDept(r.department);
      if (r.department && !departmentId) unknownDept++;
      let linkedin: string | null = r.linkedin || null;
      if (linkedin && !/^https?:\/\//i.test(linkedin)) linkedin = `https://${linkedin}`;
      values.push({
        name: r.name,
        role: { pt: r.rolePt || r.roleEn, en: r.roleEn || r.rolePt },
        departmentId,
        linkedin,
        year: r.year || null,
        visible: r.visible,
        position: pos++,
      });
    }
    for (let i = 0; i < values.length; i += 100) await db.insert(schema.teamMember).values(values.slice(i, i + 100));
    refresh(TAGS.team);
    return { created: values.length, skipped, unknownDept };
  });
}
