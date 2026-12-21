import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { makeActor, type Actor, type DepartmentRef, type ProjectRef } from "./ownership";

export type Refs = { projects: ProjectRef[]; departments: DepartmentRef[] };

/** Projetos e departamentos (tabelas pequenas, lidas por pedido). */
export async function loadRefs(): Promise<Refs> {
  const [projects, depts] = await Promise.all([
    db.select().from(schema.invProject).orderBy(asc(schema.invProject.id)),
    db.select().from(schema.department).orderBy(asc(schema.department.position)),
  ]);
  return {
    projects: projects.map((p) => ({ id: p.id, code: p.code, name: p.name })),
    departments: depts.map((d) => ({ id: d.id, slug: d.slug, name: d.name.pt, code: d.code })),
  };
}

/** Quem está a agir, com os departamentos que escolheu no perfil. */
export async function loadActor(userId: string, isAdmin: boolean, refs?: Refs): Promise<Actor> {
  const r = refs ?? (await loadRefs());
  const mine = await db
    .select({ id: schema.invUserDepartment.departmentId })
    .from(schema.invUserDepartment)
    .where(eq(schema.invUserDepartment.userId, userId));
  return makeActor({ userId, isAdmin }, mine.map((m) => m.id), r.departments, r.projects);
}
