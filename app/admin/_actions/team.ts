"use server";

import { eq } from "drizzle-orm";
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

export async function deleteTeamMember(id: string) {
  return guarded("content:write", async () => {
    await db.delete(schema.teamMember).where(eq(schema.teamMember.id, idSchema.parse(id)));
    refresh(TAGS.team);
  });
}
