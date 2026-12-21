import { z } from "zod";

const schema = z.object({
  BETTER_AUTH_SECRET: z.string().min(1),
  RESEND_API_KEY: z.string().min(1),
  EMAIL_FROM: z.string().min(3),
  EMAIL_REPLY_TO: z.string().optional(),
  EMAIL_NOTIFY_TO: z.string().optional(),
  ALLOWED_EMAIL_DOMAINS: z.string().default("up.pt,portospaceteam.pt"),
  OWNER_EMAIL: z.string().optional(),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  BLOB_PRIVATE_READ_WRITE_TOKEN: z.string().optional(),
});

let cached: z.infer<typeof schema> | undefined;

/** Validação lazy: só falha quando uma variável é realmente necessária (não no build). */
export function env() {
  cached ??= schema.parse(process.env);
  return cached;
}

/**
 * URL público do site. Em produção usa BETTER_AUTH_URL; em previews do Vercel
 * usa o URL do branch, para que cookies/links funcionem sem configuração extra.
 */
export function siteUrl(): string {
  if (process.env.BETTER_AUTH_URL && process.env.VERCEL_ENV !== "preview") {
    return process.env.BETTER_AUTH_URL.replace(/\/$/, "");
  }
  const host = process.env.VERCEL_BRANCH_URL ?? process.env.VERCEL_URL;
  if (host) return `https://${host}`;
  return (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export function allowedEmailDomains(): string[] {
  return env()
    .ALLOWED_EMAIL_DOMAINS.split(",")
    .map((d) => d.trim().toLowerCase().replace(/^@/, ""))
    .filter(Boolean);
}

/** Endereço puro do remetente, ex.: "Nome <a@b.pt>" → "a@b.pt" */
export function notifyAddress(): string {
  // por omissão, a direção (nunca o remetente: enviar para o próprio no-reply perderia os avisos)
  const raw = env().EMAIL_NOTIFY_TO?.trim() || "direcao@portospaceteam.pt";
  return raw.match(/<(.+)>/)?.[1] ?? raw;
}
