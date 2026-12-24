import "server-only";
import { render } from "@react-email/render";
import { and, eq } from "drizzle-orm";
import { after } from "next/server";
import type { ReactElement } from "react";
import { db, schema } from "@/db";
import { deliver, drainOutbox, enqueueEmail, outboxPending } from "./outbox";
import { DAILY_LIMIT, DAILY_LIMIT_ERROR, isQuotaError, sentLast24h } from "./quota";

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
  /**
   * Envio em massa com fila própria (newsletter): sem quota devolve erro em vez de ir para a fila geral
   * (quem chama já guarda o que falta e retoma depois).
   */
  bulk?: boolean;
};

export type SendEmailResult = { ok: true; id?: string; skipped?: boolean; queued?: boolean } | { ok: false; error: string };

/**
 * Único ponto de envio de email da aplicação.
 * - HTML + texto simples (menos spam)
 * - Reply-To para uma caixa real
 * - Log em `email_log` (debug e botão de reenvio)
 * - Idempotência opcional via `dedupeKey`
 * - Limite diário do Resend (100/24 h): acima disso o email vai para a fila geral (`email_outbox`)
 *   e sai assim que houver quota. `{ ok: true, queued: true }`: nada se perde.
 * Nunca lança: devolve o resultado, para um falhanço de email não partir um fluxo.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const to = Array.isArray(input.to) ? input.to.join(", ") : input.to;

  try {
    if (input.dedupeKey) {
      const [existing] = await db
        .select({ id: schema.emailLog.id })
        .from(schema.emailLog)
        .where(and(eq(schema.emailLog.dedupeKey, input.dedupeKey), eq(schema.emailLog.status, "sent")))
        .limit(1);
      if (existing) return { ok: true, skipped: true };
    }

    const [html, text] = await Promise.all([render(input.react), render(input.react, { plainText: true })]);
    const payload = { to, template: input.template, subject: input.subject, html, text, replyTo: input.replyTo, headers: input.headers };
    const queue = async (): Promise<SendEmailResult> => {
      if (input.bulk) return { ok: false, error: DAILY_LIMIT_ERROR };
      await enqueueEmail({ ...payload, dedupeKey: input.dedupeKey, applicationId: input.applicationId });
      console.warn(`[email] limite diário: ${input.template} → ${to} ficou na fila`);
      return { ok: true, queued: true };
    };

    // Já no limite das últimas 24 h → fila (a newsletter só usa 90, deixando 10 para estes)
    if ((await sentLast24h()) >= DAILY_LIMIT) return await queue();

    const res = await deliver(payload);
    if (res.error) {
      if (isQuotaError(res.error)) return await queue(); // o Resend diz que não há quota: fila
      throw new Error(res.error);
    }

    await db
      .insert(schema.emailLog)
      .values({ to, template: input.template, subject: input.subject, dedupeKey: input.dedupeKey, providerId: res.id, status: "sent", applicationId: input.applicationId })
      .onConflictDoNothing();

    // aproveita a ocasião para despachar emails que estavam em fila (sem atrasar este pedido)
    if (!input.bulk) {
      try {
        after(async () => {
          if ((await outboxPending()) > 0) await drainOutbox(3).catch(() => {});
        });
      } catch {
        /* fora de um pedido (scripts/testes): ignora */
      }
    }
    return { ok: true, id: res.id };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[email] falhou (${input.template} → ${to}):`, message);
    await db
      .insert(schema.emailLog)
      .values({ to, template: input.template, subject: input.subject, status: "failed", error: message, applicationId: input.applicationId })
      .catch(() => {});
    return { ok: false, error: message };
  }
}
