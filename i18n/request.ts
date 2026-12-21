import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { applyOverrides } from "@/lib/site-content-pages";
import { getContentOverrides } from "@/lib/site-content";
import { routing } from "./routing";

/**
 * Mensagens divididas por namespace (um ficheiro por área) para facilitar
 * o trabalho em paralelo e manter ficheiros pequenos.
 */
const NAMESPACES = ["common", "home", "about", "projects", "competitions", "events", "sponsors", "contact", "newsletter", "apply", "legal"] as const;

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;

  const entries = await Promise.all(
    NAMESPACES.map(async (ns) => {
      try {
        const mod = await import(`../messages/${locale}/${ns}.json`);
        return [ns, mod.default] as const;
      } catch {
        return [ns, {}] as const;
      }
    }),
  );

  const messages = Object.fromEntries(entries);
  // Textos editados no admin (Definições → Textos). Se a BD falhar, usa os textos originais.
  const overrides = await getContentOverrides().catch(() => ({ pt: {}, en: {} }));
  return { locale, messages: applyOverrides(messages, overrides[locale]) };
});
