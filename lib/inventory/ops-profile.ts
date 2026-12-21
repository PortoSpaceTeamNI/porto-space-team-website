import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { InventoryError } from "./errors";
import type { Actor } from "./ownership";

/** Os departamentos que cada pessoa escolhe no perfil (define o que pode editar). */
export async function setMyDepartments(actor: Actor, departmentIds: string[]): Promise<void> {
  const ids = [...new Set(departmentIds)];
  if (ids.length) {
    const found = await db.select({ id: schema.department.id }).from(schema.department).where(inArray(schema.department.id, ids));
    if (found.length !== ids.length) throw new InventoryError("Departamento desconhecido.");
  }
  await db.batch([
    db.delete(schema.invUserDepartment).where(eq(schema.invUserDepartment.userId, actor.userId)),
    ...(ids.length ? [db.insert(schema.invUserDepartment).values(ids.map((departmentId) => ({ userId: actor.userId, departmentId })))] : []),
  ]);
}
