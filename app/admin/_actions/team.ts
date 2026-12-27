"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { MAX_DOC_SIZE, deletePrivate, uploadPrivate } from "@/lib/storage";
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

/** Corrigir um nome na Equipa corrige-o também onde a pessoa é responsável no Dashboard. */
async function renameInDashboard(from: string, to: string) {
  // a mesma pessoa pode estar noutro ano com o nome antigo: aí o nome continua válido
  const [still] = await db.select({ id: schema.teamMember.id }).from(schema.teamMember).where(eq(schema.teamMember.name, from)).limit(1);
  if (still) return;
  await Promise.all([
    db.update(schema.partnerTask).set({ assigneeName: to }).where(eq(schema.partnerTask.assigneeName, from)),
    db.update(schema.partnerCompany).set({ ownerName: to }).where(eq(schema.partnerCompany.ownerName, from)),
    db.update(schema.partnerSponsorship).set({ ownerName: to }).where(eq(schema.partnerSponsorship.ownerName, from)),
    db.update(schema.partnerCounterpart).set({ ownerName: to }).where(eq(schema.partnerCounterpart.ownerName, from)),
    db.update(schema.partnerNeed).set({ requestedBy: to }).where(eq(schema.partnerNeed.requestedBy, from)),
  ]);
}

export async function saveTeamMember(data: TeamInput) {
  return guarded("team:write", async () => {
    const { id, ...v } = input.parse(data);
    if (id) {
      const [before] = await db.select({ name: schema.teamMember.name }).from(schema.teamMember).where(eq(schema.teamMember.id, id)).limit(1);
      await db.update(schema.teamMember).set(v).where(eq(schema.teamMember.id, id));
      if (before && before.name.trim() !== v.name.trim()) await renameInDashboard(before.name.trim(), v.name.trim());
    }
    else await db.insert(schema.teamMember).values({ ...v, position: await nextPosition(schema.teamMember) });
    refresh(TAGS.team);
  });
}

export async function moveTeamMember(id: string, dir: "up" | "down") {
  return guarded("team:write", async () => {
    await movePosition(schema.teamMember, idSchema.parse(id), dirSchema.parse(dir));
    refresh(TAGS.team);
  });
}

/** Guarda a ordem completa da equipa de uma só vez. */
export async function reorderTeam(ids: string[]) {
  return guarded("team:write", async () => {
    const list = z.array(idSchema).max(1000).parse(ids);
    await Promise.all(list.map((id, i) => db.update(schema.teamMember).set({ position: i }).where(eq(schema.teamMember.id, id))));
    refresh(TAGS.team);
  });
}

/** Mostra/esconde vários membros no site. */
export async function setTeamVisibility(ids: string[], visible: boolean) {
  return guarded("team:write", async () => {
    const list = z.array(idSchema).min(1).max(1000).parse(ids);
    await db.update(schema.teamMember).set({ visible: z.boolean().parse(visible) }).where(inArray(schema.teamMember.id, list));
    refresh(TAGS.team);
  });
}

export async function deleteTeamMember(id: string) {
  return guarded("team:write", async () => {
    const [m] = await db.select({ p: schema.teamMember.membershipFormPath }).from(schema.teamMember).where(eq(schema.teamMember.id, idSchema.parse(id))).limit(1);
    if (m?.p) await deletePrivate(m.p);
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
  return guarded("team:write", async () => {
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

/** Ficha de associado (PDF) de um membro. Fica em acesso privado; só quem gere a equipa a abre. */
export async function uploadMembershipForm(formData: FormData) {
  return guarded<{ name: string; path: string; at: string }>("team:write", async () => {
    const id = idSchema.parse(String(formData.get("id") ?? ""));
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new z.ZodError([{ code: "custom", path: [], message: "Escolhe um ficheiro PDF." }]);
    if (file.type !== "application/pdf") throw new z.ZodError([{ code: "custom", path: [], message: "A ficha tem de ser um PDF." }]);
    if (file.size > MAX_DOC_SIZE) throw new z.ZodError([{ code: "custom", path: [], message: "Ficheiro demasiado grande (máx. 5 MB)." }]);
    const [m] = await db.select({ p: schema.teamMember.membershipFormPath }).from(schema.teamMember).where(eq(schema.teamMember.id, id)).limit(1);
    if (!m) throw new z.ZodError([{ code: "custom", path: [], message: "Membro não encontrado." }]);
    const path = await uploadPrivate(file, `membership/${id}`);
    const at = new Date();
    await db.update(schema.teamMember).set({ membershipFormPath: path, membershipFormName: file.name.slice(0, 160), membershipFormAt: at }).where(eq(schema.teamMember.id, id));
    if (m.p) await deletePrivate(m.p);
    return { name: file.name, path, at: at.toISOString() };
  });
}

export async function removeMembershipForm(id: string) {
  return guarded("team:write", async () => {
    const mid = idSchema.parse(id);
    const [m] = await db.select({ p: schema.teamMember.membershipFormPath }).from(schema.teamMember).where(eq(schema.teamMember.id, mid)).limit(1);
    await db.update(schema.teamMember).set({ membershipFormPath: null, membershipFormName: null, membershipFormAt: null }).where(eq(schema.teamMember.id, mid));
    if (m?.p) await deletePrivate(m.p);
  });
}

const TEAM_YEARS_KEY = "team_years";

/** Acrescenta um ano letivo à lista da Equipa (para poder atribuir membros e ver a equipa nesse ano). */
export async function addTeamYear(start: number) {
  return guarded("team:write", async () => {
    const y = z.number().int().min(2015, "Ano inválido").max(2100, "Ano inválido").parse(start);
    const key = `${y}/${String(y + 1).slice(2)}`;
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, TEAM_YEARS_KEY)).limit(1);
    const cur = Array.isArray(row?.value) ? (row.value as string[]) : [];
    if (cur.includes(key)) return;
    const value = [...cur, key].sort();
    await db.insert(schema.siteSetting).values({ key: TEAM_YEARS_KEY, value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    revalidatePath("/admin/team");
  });
}
