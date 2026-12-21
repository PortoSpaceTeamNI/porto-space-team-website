"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { guarded, idSchema, loc, optUrl } from "../_lib/action";

const input = z.object({
  id: idSchema.optional(),
  name: z.string().trim().min(1, "Indica o nome"),
  description: loc,
  location: optUrl,
  startsAt: z.string().datetime("Data de início inválida"),
  endsAt: z.string().datetime().nullable().optional(),
  countdownAt: z.string().datetime().nullable().optional(),
  url: optUrl,
  coverUrl: optUrl,
  featured: z.boolean(),
  visible: z.boolean(),
});
export type CompetitionInput = z.input<typeof input>;

export async function saveCompetition(data: CompetitionInput) {
  return guarded("competitions:write", async () => {
    const { id, startsAt, endsAt, countdownAt, ...rest } = input.parse(data);
    const v = { ...rest, startsAt: new Date(startsAt), endsAt: endsAt ? new Date(endsAt) : null, countdownAt: countdownAt ? new Date(countdownAt) : null };
    if (v.endsAt && v.endsAt < v.startsAt) throw new z.ZodError([{ code: "custom", path: [], message: "O fim é anterior ao início" }]);
    if (id) await db.update(schema.competition).set(v).where(eq(schema.competition.id, id));
    else await db.insert(schema.competition).values(v);
    refresh(TAGS.competitions);
  });
}

export async function deleteCompetition(id: string) {
  return guarded("competitions:write", async () => {
    await db.delete(schema.competition).where(eq(schema.competition.id, idSchema.parse(id)));
    refresh(TAGS.competitions);
  });
}

/** Arquiva (some do site, fica guardada) ou repõe uma competição. */
export async function archiveCompetition(id: string, archived: boolean) {
  return guarded("competitions:write", async () => {
    await db
      .update(schema.competition)
      .set({ archivedAt: archived ? new Date() : null })
      .where(eq(schema.competition.id, idSchema.parse(id)));
    refresh(TAGS.competitions);
  });
}
