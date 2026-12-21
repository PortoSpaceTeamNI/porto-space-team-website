"use server";

import { count, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { dirSchema, guarded, idSchema, loc, locOpt, movePosition, nextPosition } from "../_lib/action";

const slugSchema = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug inválido (minúsculas, números e hífenes)");

const input = z.object({
  id: idSchema.optional(),
  slug: slugSchema,
  code: z.string().trim().min(1, "Indica o código").max(8).transform((v) => v.toUpperCase()),
  name: loc,
  description: loc,
  skills: z.array(z.object({ en: z.string().trim().min(1), pt: z.string().trim().min(1) })),
  open: z.boolean(),
  visible: z.boolean(),
});
export type DepartmentInput = z.input<typeof input>;

export async function saveDepartment(data: DepartmentInput) {
  return guarded("departments:write", async () => {
    const { id, ...v } = input.parse(data);
    if (id) await db.update(schema.department).set(v).where(eq(schema.department.id, id));
    else await db.insert(schema.department).values({ ...v, position: await nextPosition(schema.department) });
    refresh(TAGS.departments, TAGS.team);
  });
}

export async function setDepartmentFlag(id: string, flag: "open" | "visible", value: boolean) {
  return guarded("departments:write", async () => {
    idSchema.parse(id);
    await db
      .update(schema.department)
      .set(flag === "open" ? { open: value } : { visible: value })
      .where(eq(schema.department.id, id));
    refresh(TAGS.departments);
  });
}

export async function moveDepartment(id: string, dir: "up" | "down") {
  return guarded("departments:write", async () => {
    await movePosition(schema.department, idSchema.parse(id), dirSchema.parse(dir));
    refresh(TAGS.departments);
  });
}

export async function deleteDepartment(id: string) {
  const r = await guarded("departments:write", async () => {
    idSchema.parse(id);
    const [{ n }] = await db
      .select({ n: count() })
      .from(schema.applicationChoice)
      .where(eq(schema.applicationChoice.departmentId, id));
    if (n > 0) {
      throw new z.ZodError([
        {
          code: "custom",
          path: [],
          message: `Este departamento tem ${n} candidatura(s) associada(s) e não pode ser apagado. Esconde-o ou fecha as candidaturas.`,
        },
      ]);
    }
    await db.delete(schema.department).where(eq(schema.department.id, id));
    refresh(TAGS.departments, TAGS.team);
  });
  return r;
}

const applyTexts = z.object({
  id: idSchema,
  description: locOpt.optional(),
  requirements: z.array(locOpt).max(12),
});
export type ApplyTextsInput = z.input<typeof applyTexts>;

/** Textos longos mostrados aos candidatos (Candidaturas → Editar departamentos e vagas). */
export async function saveApplyTexts(data: ApplyTextsInput) {
  return guarded("applications:write", async () => {
    const v = applyTexts.parse(data);
    const hasText = !!(v.description?.pt?.trim() || v.description?.en?.trim());
    await db
      .update(schema.department)
      .set({
        applyDescription: hasText ? { pt: v.description?.pt?.trim() ?? "", en: v.description?.en?.trim() ?? "" } : null,
        applyRequirements: v.requirements.filter((r) => r.pt.trim() || r.en.trim()),
      })
      .where(eq(schema.department.id, v.id));
    refresh(TAGS.departments);
  });
}

/** Abre/fecha as vagas de um departamento nas candidaturas (não mexe na visibilidade no site). */
export async function setDepartmentVacancies(input: { id: string; open: boolean }) {
  return guarded("applications:write", async () => {
    const v = z.object({ id: idSchema, open: z.boolean() }).parse(input);
    await db.update(schema.department).set({ open: v.open }).where(eq(schema.department.id, v.id));
    refresh(TAGS.departments);
  });
}
