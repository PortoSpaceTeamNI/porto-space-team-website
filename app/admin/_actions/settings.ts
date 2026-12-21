"use server";

import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { refresh } from "@/lib/refresh";
import { guarded } from "../_lib/action";

const stats = z.object({
  founded: z.number().int().min(1900).max(2100),
  members: z.number().int().min(0).max(10000),
  projects: z.number().int().min(0).max(1000),
});
export type StatsInput = z.input<typeof stats>;

export async function saveStats(data: StatsInput) {
  return guarded("content:write", async () => {
    const value = stats.parse(data);
    await db
      .insert(schema.siteSetting)
      .values({ key: "stats", value })
      .onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    refresh(TAGS.settings);
  });
}
