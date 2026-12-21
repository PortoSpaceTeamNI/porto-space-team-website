import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env";
import { routing } from "@/i18n/routing";
import { getProjects } from "@/lib/data";

export const revalidate = 3600;

const STATIC = ["", "/about", "/projects", "/competitions", "/events", "/sponsors", "/apply", "/contact", "/newsletter", "/newsletter/archive", "/privacy", "/terms"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const projects = await getProjects().catch(() => []);
  const now = new Date();

  const entries: { path: string; lastModified: Date; priority: number }[] = [
    ...STATIC.map((path) => ({ path, lastModified: now, priority: path === "" ? 1 : path === "/apply" ? 0.9 : 0.7 })),
    ...projects.map((p) => ({ path: `/projects/${p.slug}`, lastModified: p.updatedAt, priority: 0.8 })),
  ];

  return entries.flatMap(({ path, lastModified, priority }) =>
    routing.locales.map((locale) => ({
      url: `${base}/${locale}${path}`,
      lastModified,
      priority,
      alternates: {
        languages: Object.fromEntries(routing.locales.map((l) => [l, `${base}/${l}${path}`])),
      },
    })),
  );
}
