import "server-only";
import { Resend } from "resend";
import { render } from "@react-email/render";
import { and, eq } from "drizzle-orm";
import type { ReactElement } from "react";
import { db, schema } from "@/db";
import { env } from "@/lib/env";

let client: Resend | undefined;
const resend = () => (client ??= new Resend(env().RESEND_API_KEY));

export type SendEmailInput = {
  to: string | string[];
  template: string;
  subject: string;
  react: ReactElement;
  /** Se já existir um envio com sucesso com esta chave, não volta a enviar. */
  dedupeKey?: string;
  applicationId?: string;
  /** Cabeçalhos extra (ex.: List-Unsubscribe) */
  headers?: Record<string, string>;
  replyTo?: string;
};

export type SendEmailResult = { ok: true; id?: string; skipped?: boolean } | { ok: false; error: string };

/**
 * Único ponto de envio de email da aplicação.
 * - HTML + texto simples (menos spam)
 * - Reply-To para uma caixa real
 * - Log em `email_log` (debug e botão de reenvio)
 * - Idempotência opcional via `dedupeKey`
 * Nunca lança: devolve o resultado, para um falhanço de email não partir um fluxo.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const to = Array.isArray(input.to) ? input.to.join(", ") : input.to;

  if (input.dedupeKey) {
    const [existing] = await db
      .select({ id: schema.emailLog.id })
      .from(schema.emailLog)
      .where(and(eq(schema.emailLog.dedupeKey, input.dedupeKey), eq(schema.emailLog.status, "sent")))
      .limit(1);
    if (existing) return { ok: true, skipped: true };
  }

  try {
    const [html, text] = await Promise.all([
      render(input.react),
      render(input.react, { plainText: true }),
    ]);

    const { data, error } = await resend().emails.send({
      from: env().EMAIL_FROM,
      to: input.to,
      subject: input.subject,
      html,
      text,
      replyTo: input.replyTo ?? env().EMAIL_REPLY_TO,
      headers: input.headers,
    });
    if (error) throw new Error(error.message);

    await db
      .insert(schema.emailLog)
      .values({
        to,
        template: input.template,
        subject: input.subject,
        dedupeKey: input.dedupeKey,
        providerId: data?.id,
        status: "sent",
        applicationId: input.applicationId,
      })
      .onConflictDoNothing();
    return { ok: true, id: data?.id };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[email] falhou (${input.template} → ${to}):`, message);
    await db
      .insert(schema.emailLog)
      .values({
        to,
        template: input.template,
        subject: input.subject,
        status: "failed",
        error: message,
        applicationId: input.applicationId,
      })
      .catch(() => {});
    return { ok: false, error: message };
  }
}
