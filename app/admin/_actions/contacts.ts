"use server";

import { revalidatePath } from "next/cache";
import { inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requirePermission } from "@/lib/session";
import { run, type ActionResult } from "../_lib/result";

const ids = z.array(z.uuid()).min(1).max(200);

export async function setContactStatus(input: { ids: string[]; status: "new" | "read" | "replied" }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("contacts:write");
    const p = z.object({ ids, status: z.enum(["new", "read", "replied"]) }).parse(input);
    await db.update(schema.contact).set({ status: p.status }).where(inArray(schema.contact.id, p.ids));
    revalidatePath("/admin/contacts");
    revalidatePath("/admin");
    return {};
  });
}

export async function archiveContacts(input: { ids: string[]; archived: boolean }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("contacts:write");
    const p = z.object({ ids, archived: z.boolean() }).parse(input);
    await db
      .update(schema.contact)
      .set({ archivedAt: p.archived ? new Date() : null })
      .where(inArray(schema.contact.id, p.ids));
    revalidatePath("/admin/contacts");
    revalidatePath("/admin");
    return {};
  });
}

export async function deleteContacts(input: { ids: string[] }): Promise<ActionResult> {
  return run(async () => {
    await requirePermission("contacts:write");
    const p = z.object({ ids }).parse(input);
    await db.delete(schema.contact).where(inArray(schema.contact.id, p.ids));
    revalidatePath("/admin/contacts");
    revalidatePath("/admin");
    return {};
  });
}
