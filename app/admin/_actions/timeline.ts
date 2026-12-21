"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { dirSchema, guarded, idSchema, loc, movePosition, nextPosition } from "../_lib/action";

const input = z.object({
  id: idSchema.optional(),
  year: z.number().int().min(2000).max(2100),
  title: loc,
  subtitle: loc,
  images: z.array(z.string().min(1)).max(40, "Máximo de 40 imagens"),
  tag: z.string().trim().max(40).nullable().optional().transform((v) => v || null),
});
export type TimelineInput = z.input<typeof input>;

export async function saveTimelineItem(data: TimelineInput) {
  return guarded("history:write", async () => {
    const { id, ...v } = input.parse(data);
    if (id) await db.update(schema.timelineItem).set(v).where(eq(schema.timelineItem.id, id));
    else await db.insert(schema.timelineItem).values({ ...v, position: await nextPosition(schema.timelineItem) });
    refresh(TAGS.timeline);
  });
}

/** Reordena dentro do mesmo ano (a timeline ordena por ano desc, depois posição). */
export async function moveTimelineItem(id: string, dir: "up" | "down") {
  return guarded("history:write", async () => {
    idSchema.parse(id);
    const [row] = await db.select({ y: schema.timelineItem.year }).from(schema.timelineItem).where(eq(schema.timelineItem.id, id));
    if (!row) return;
    await movePosition(schema.timelineItem, id, dirSchema.parse(dir), eq(schema.timelineItem.year, row.y));
    refresh(TAGS.timeline);
  });
}

/** Guarda a ordem de todos os marcos de um ano de uma só vez. */
export async function reorderTimeline(year: number, ids: string[]) {
  return guarded("history:write", async () => {
    const y = z.number().int().parse(year);
    const list = z.array(idSchema).max(500).parse(ids);
    await Promise.all(
      list.map((id, i) =>
        db.update(schema.timelineItem).set({ position: i }).where(and(eq(schema.timelineItem.id, id), eq(schema.timelineItem.year, y))),
      ),
    );
    refresh(TAGS.timeline);
  });
}

export async function deleteTimelineItem(id: string) {
  return guarded("history:write", async () => {
    await db.delete(schema.timelineItem).where(eq(schema.timelineItem.id, idSchema.parse(id)));
    refresh(TAGS.timeline);
  });
}
