import type { Localized } from "@/db/schema";

export const loc = (l: Localized | null | undefined, locale: string) =>
  l ? l[locale === "en" ? "en" : "pt"] || l.pt || l.en : "";
