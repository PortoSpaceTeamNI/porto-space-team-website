import type { Metadata } from "next";
import { siteUrl } from "@/lib/env";
import { routing, type Locale } from "@/i18n/routing";

const SITE_NAME = "Porto Space Team";

/** Caminho localizado absoluto, ex.: ("pt", "/about") → https://…/pt/about */
export function localizedUrl(locale: Locale, path = "") {
  const clean = path === "/" ? "" : path;
  return `${siteUrl()}/${locale}${clean}`;
}

/** Metadados comuns: título, descrição, OpenGraph e alternates pt/en. */
export function pageMetadata({
  locale,
  path = "",
  title,
  description,
  image,
  noindex,
}: {
  locale: Locale;
  path?: string;
  title: string;
  description: string;
  image?: string | null;
  noindex?: boolean;
}): Metadata {
  const url = localizedUrl(locale, path);
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: {
        ...Object.fromEntries(routing.locales.map((l) => [l, localizedUrl(l, path)])),
        "x-default": localizedUrl(routing.defaultLocale, path),
      },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url,
      locale: locale === "pt" ? "pt_PT" : "en_GB",
      images: image ? [{ url: image }] : undefined,
    },
    twitter: { card: "summary_large_image", title, description, images: image ? [image] : undefined },
    robots: noindex ? { index: false, follow: false } : undefined,
  };
}
