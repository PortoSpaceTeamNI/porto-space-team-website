/** Páginas de textos editáveis nas Definições. Cada uma agrupa chaves das mensagens (`messages/<locale>/<ns>.json`). */
export type ContentPage = { slug: string; title: string; description: string; ns: string; prefix?: string };

export const CONTENT_PAGES: ContentPage[] = [
  { slug: "home", title: "Página inicial", description: "Topo, “Quem somos”, departamentos, projetos, patrocinadores e apelo final.", ns: "home" },
  { slug: "about", title: "Sobre", description: "Missão, números, história, equipa e apelo final.", ns: "about" },
  { slug: "contact", title: "Contacto", description: "Textos da página de contacto e do formulário.", ns: "contact" },
  { slug: "projects", title: "Projetos", description: "Textos das páginas de projetos.", ns: "projects" },
  { slug: "competitions", title: "Competições", description: "Textos da página de competições e dos blocos EuRoC / CubeSat.", ns: "competitions" },
  { slug: "events", title: "Eventos", description: "Textos da página de eventos.", ns: "events" },
  { slug: "sponsors", title: "Patrocinadores", description: "Textos da página de patrocinadores.", ns: "sponsors" },
  { slug: "newsletter", title: "Newsletter", description: "Textos da subscrição, confirmação e arquivo.", ns: "newsletter" },
  { slug: "apply", title: "Candidaturas", description: "Textos da página de candidatura (as vagas e textos por departamento editam-se em Candidaturas).", ns: "apply" },
  { slug: "footer", title: "Menu e rodapé", description: "Itens do menu, slogan e rodapé.", ns: "common" },
  { slug: "privacy", title: "Privacidade", description: "Política de privacidade.", ns: "legal", prefix: "privacy" },
  { slug: "terms", title: "Termos", description: "Termos e condições.", ns: "legal", prefix: "terms" },
];

export const pageBySlug = (slug: string) => CONTENT_PAGES.find((p) => p.slug === slug);

export type FlatMessages = Record<string, string>;

/** Achata um JSON de mensagens em `caminho.com.pontos` → texto (arrays por índice). */
export function flatten(obj: unknown, base = "", out: FlatMessages = {}): FlatMessages {
  if (typeof obj === "string") out[base] = obj;
  else if (Array.isArray(obj)) obj.forEach((v, i) => flatten(v, base ? `${base}.${i}` : String(i), out));
  else if (obj && typeof obj === "object") for (const [k, v] of Object.entries(obj)) flatten(v, base ? `${base}.${k}` : k, out);
  return out;
}

/** Aplica overrides (só em folhas de texto que já existem) sem mutar o original. */
export function applyOverrides<T>(messages: T, overrides: FlatMessages): T {
  const clone = structuredClone(messages) as Record<string, unknown>;
  for (const [path, value] of Object.entries(overrides)) {
    const keys = path.split(".");
    let node: unknown = clone;
    for (let i = 0; i < keys.length - 1 && node && typeof node === "object"; i++) node = (node as Record<string, unknown>)[keys[i]];
    const last = keys[keys.length - 1];
    if (node && typeof node === "object" && typeof (node as Record<string, unknown>)[last] === "string") (node as Record<string, unknown>)[last] = value;
  }
  return clone as T;
}
