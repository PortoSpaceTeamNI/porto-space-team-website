import "server-only";
import { unstable_cache as cache } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import type { FlatMessages } from "./site-content-pages";

export type ContentOverrides = { pt: FlatMessages; en: FlatMessages };
export const CONTENT_KEY = "content";

/** Textos editados no admin (site_setting "content"): { pt: {"home.hero.title": "…"}, en: {…} }. */
export const getContentOverrides = cache(
  async (): Promise<ContentOverrides> => {
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, CONTENT_KEY)).limit(1);
    const v = (row?.value ?? {}) as Partial<ContentOverrides>;
    return { pt: v.pt ?? {}, en: v.en ?? {} };
  },
  ["content-overrides", "v1"],
  { tags: [TAGS.settings], revalidate: 3600 },
);
