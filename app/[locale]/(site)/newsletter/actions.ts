"use server";

import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { siteUrl } from "@/lib/env";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email/send";
import { newsletterConfirmEmail, newsletterWelcomeEmail } from "@/lib/email/messages";

export type SubscribeState =
  | { status: "idle" }
  | { status: "success"; already?: boolean; pending?: boolean }
  | {
      status: "error";
      fields?: Partial<Record<"name" | "email", "name" | "email">>;
      form?: "generic" | "rate";
      values?: { name: string; email: string };
    };

const input = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(200),
  locale: z.enum(["pt", "en"]),
});

const confirmUrl = (locale: string, token: string) =>
  `${siteUrl()}/${locale}/newsletter/confirm?token=${encodeURIComponent(token)}`;

const unsubscribeUrl = (locale: string, token: string) =>
  `${siteUrl()}/${locale}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`;

export async function subscribeNewsletter(_prev: SubscribeState, formData: FormData): Promise<SubscribeState> {
  if (String(formData.get("website") ?? "").trim() !== "") return { status: "success" }; // honeypot

  const values = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
  };

  const h = await headers();
  const limit = await rateLimit(`newsletter:${clientIp(h)}`, 5, 60 * 60 * 1000);
  if (!limit.ok) return { status: "error", form: "rate", values };

  const parsed = input.safeParse({ ...values, locale: formData.get("locale") === "en" ? "en" : "pt" });
  if (!parsed.success) {
    const fields: Extract<SubscribeState, { status: "error" }>["fields"] = {};
    for (const issue of parsed.error.issues) {
      if (issue.path[0] === "name") fields.name = "name";
      if (issue.path[0] === "email") fields.email = "email";
    }
    return { status: "error", fields, values };
  }

  const { name, locale } = parsed.data;
  const email = parsed.data.email.toLowerCase();

  try {
    const [existing] = await db
      .select()
      .from(schema.newsletterSubscriber)
      .where(eq(schema.newsletterSubscriber.email, email))
      .limit(1);

    // já subscrito, ativo e confirmado: não reenviar email
    if (existing && !existing.unsubscribedAt && existing.confirmedAt) return { status: "success", already: true };

    let token: string;
    if (existing) {
      // voltar a subscrever (ou reenviar a confirmação): fica por confirmar
      token = existing.token;
      await db
        .update(schema.newsletterSubscriber)
        .set({ unsubscribedAt: null, confirmedAt: null, subscribedAt: new Date(), name, locale, source: "site" })
        .where(eq(schema.newsletterSubscriber.id, existing.id));
    } else {
      token = randomBytes(24).toString("base64url");
      await db.insert(schema.newsletterSubscriber).values({ email, name, locale, token, source: "site" });
    }

    const msg = newsletterConfirmEmail({ locale, name, confirmUrl: confirmUrl(locale, token), unsubscribeUrl: unsubscribeUrl(locale, token) });
    await sendEmail({
      to: email,
      template: "newsletter-confirm",
      headers: { "List-Unsubscribe": `<${unsubscribeUrl(locale, token)}>` },
      ...msg,
      // um pedido de confirmação por email/dia (evita reenvios em massa)
      dedupeKey: `newsletter-confirm:${token}:${new Date().toISOString().slice(0, 10)}`,
    });
    return { status: "success", pending: true };
  } catch (e) {
    console.error("[newsletter] subscrever falhou:", e);
    return { status: "error", form: "generic", values };
  }
}

export type UnsubscribeResult = { ok: true } | { ok: false; reason: "invalid" | "error" };

export async function unsubscribeByToken(token: string): Promise<UnsubscribeResult> {
  if (!token || token.length > 200) return { ok: false, reason: "invalid" };
  try {
    const [row] = await db
      .update(schema.newsletterSubscriber)
      .set({ unsubscribedAt: new Date() })
      .where(eq(schema.newsletterSubscriber.token, token))
      .returning({ id: schema.newsletterSubscriber.id });
    return row ? { ok: true } : { ok: false, reason: "invalid" };
  } catch (e) {
    console.error("[newsletter] cancelar falhou:", e);
    return { ok: false, reason: "error" };
  }
}

export type ConfirmResult = { ok: true } | { ok: false; reason: "invalid" | "error" };

/** Confirma o email (duplo consentimento) e envia as boas-vindas. Por POST: scanners de email não confirmam sozinhos. */
export async function confirmByToken(token: string): Promise<ConfirmResult> {
  if (!token || token.length > 200) return { ok: false, reason: "invalid" };
  try {
    const [row] = await db.select().from(schema.newsletterSubscriber).where(eq(schema.newsletterSubscriber.token, token)).limit(1);
    if (!row) return { ok: false, reason: "invalid" };
    if (!row.confirmedAt || row.unsubscribedAt) {
      await db
        .update(schema.newsletterSubscriber)
        .set({ confirmedAt: row.confirmedAt ?? new Date(), unsubscribedAt: null })
        .where(eq(schema.newsletterSubscriber.id, row.id));
      const locale = row.locale === "en" ? "en" : "pt";
      const msg = newsletterWelcomeEmail({ locale, name: row.name, unsubscribeUrl: unsubscribeUrl(locale, row.token) });
      await sendEmail({
        to: row.email,
        template: "newsletter-welcome",
        headers: { "List-Unsubscribe": `<${unsubscribeUrl(locale, row.token)}>` },
        dedupeKey: `newsletter-welcome:${row.id}`,
        ...msg,
      });
    }
    return { ok: true };
  } catch (e) {
    console.error("[newsletter] confirmar falhou:", e);
    return { ok: false, reason: "error" };
  }
}
