"use server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { guarded, idSchema, loc, optUrl } from "../_lib/action";

const input = z.object({
  id: idSchema.optional(),
  title: loc,
  description: loc,
  location: optUrl,
  startsAt: z.string().datetime("Data de início inválida"),
  endsAt: z.string().datetime().nullable().optional(),
  countdownAt: z.string().datetime().nullable().optional(),
  url: optUrl,
  coverUrl: optUrl,
  visible: z.boolean(),
});
export type EventInput = z.input<typeof input>;

export async function saveEvent(data: EventInput) {
  return guarded("events:write", async () => {
    const { id, startsAt, endsAt, countdownAt, ...rest } = input.parse(data);
    const v = { ...rest, startsAt: new Date(startsAt), endsAt: endsAt ? new Date(endsAt) : null, countdownAt: countdownAt ? new Date(countdownAt) : null };
    if (v.endsAt && v.endsAt < v.startsAt) throw new z.ZodError([{ code: "custom", path: [], message: "O fim é anterior ao início" }]);
    if (id) await db.update(schema.event).set(v).where(eq(schema.event.id, id));
    else await db.insert(schema.event).values(v);
    refresh(TAGS.events);
  });
}

export async function deleteEvent(id: string) {
  return guarded("events:write", async () => {
    await db.delete(schema.event).where(eq(schema.event.id, idSchema.parse(id)));
    refresh(TAGS.events);
  });
}

export async function archiveEvent(id: string, archived: boolean) {
  return guarded("events:write", async () => {
    await db.update(schema.event).set({ archivedAt: archived ? new Date() : null }).where(eq(schema.event.id, idSchema.parse(id)));
    refresh(TAGS.events);
  });
}
