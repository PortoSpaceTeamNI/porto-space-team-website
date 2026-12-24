"use server";

import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { enqueueIssue, processQueueBatch } from "@/lib/newsletter-queue";
import { deleteBlob } from "@/lib/storage";
import { guarded, idSchema, loc } from "../_lib/action";

export async function removeSubscriber(id: string) {
  return guarded("newsletter:manage", async () => {
    await db.delete(schema.newsletterSubscriber).where(eq(schema.newsletterSubscriber.id, idSchema.parse(id)));
  });
}

const blobUrl = (u: string) => {
  try {
    const x = new URL(u);
    return x.protocol === "https:" && x.hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
};

const monthsInput = z.array(z.number().int().min(1).max(12)).max(12);

const issue = z.object({
  title: loc,
  /** Data de publicação no site (ISO). Omitido = agora. */
  publishedAt: z.string().datetime().optional(),
  months: monthsInput.optional(),
  previewUrl: z.string().url().refine(blobUrl, "Imagem inválida: carrega o ficheiro pelo painel").nullable().optional(),
  // só PDFs carregados para o nosso Blob público (evita links arbitrários em emails enviados a todos os subscritores)
  pdfUrl: z
    .string()
    .url("PDF em falta")
    .refine((u) => {
      try {
        const x = new URL(u);
        return x.protocol === "https:" && x.hostname.endsWith(".public.blob.vercel-storage.com");
      } catch {
        return false;
      }
    }, "PDF inválido: carrega o ficheiro pelo painel"),
});

const YEARS_KEY = "newsletter_years";

/** Anos letivos acrescentados à mão (para existirem mesmo sem edições). Ex.: "2027/28". */
export async function addNewsletterYear(start: number) {
  return guarded("newsletter:manage", async () => {
    const y = z.number().int().min(2020, "Ano inválido").max(2100, "Ano inválido").parse(start);
    const key = `${y}/${String(y + 1).slice(2)}`;
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, YEARS_KEY)).limit(1);
    const cur = Array.isArray(row?.value) ? (row.value as string[]) : [];
    if (cur.includes(key)) return;
    const value = [...cur, key].sort();
    await db.insert(schema.siteSetting).values({ key: YEARS_KEY, value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
  });
}

/** Cria a edição (publicada no site, SEM enviar emails; o envio é manual) com o próximo número. Repete se houver corrida entre dois admins. */
export async function createIssue(data: z.input<typeof issue>) {
  return guarded<{ id: string; number: number }>("newsletter:manage", async () => {
    const { publishedAt, ...values } = issue.parse(data);
    for (let attempt = 0; attempt < 3; attempt++) {
      const [{ max }] = await db
        .select({ max: sql<number>`coalesce(max(${schema.newsletter.number}), 0)::int` })
        .from(schema.newsletter);
      try {
        const [row] = await db
          .insert(schema.newsletter)
          .values({ ...values, months: values.months ?? [], number: max + 1, sentAt: publishedAt ? new Date(publishedAt) : new Date() })
          .returning({ id: schema.newsletter.id, number: schema.newsletter.number });
        return row;
      } catch (e) {
        if (attempt === 2) throw e;
      }
    }
    throw new Error("Não foi possível numerar a edição");
  });
}

const editInput = z.object({
  id: idSchema,
  months: monthsInput.optional(),
  title: loc,
  previewUrl: z.string().url().refine(blobUrl, "Imagem inválida: carrega o ficheiro pelo painel").nullable(),
  /** Data de publicação mostrada no site (ISO). null = não publicada no site */
  publishedAt: z.string().datetime().nullable(),
});

/** Edita título, pré-visualização e data de publicação (não envia emails). */
export async function updateIssue(data: z.input<typeof editInput>) {
  return guarded("newsletter:manage", async () => {
    const { id, publishedAt, ...rest } = editInput.parse(data);
    const { months, ...fields } = rest;
    await db
      .update(schema.newsletter)
      .set({ ...fields, ...(months ? { months } : {}), sentAt: publishedAt ? new Date(publishedAt) : null })
      .where(eq(schema.newsletter.id, id));
    revalidatePath("/[locale]/newsletter", "page");
    revalidatePath("/[locale]/newsletter/archive", "page");
  });
}

const academicYearOf = (d: Date) => {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", year: "numeric", month: "numeric" }).formatToParts(d);
  const y = Number(p.find((x) => x.type === "year")?.value);
  const m = Number(p.find((x) => x.type === "month")?.value);
  const start = m >= 9 ? y : y - 1;
  return `${start}/${String(start + 1).slice(2)}`;
};

/** Remove um ano letivo: as edições desse ano vão para «Arquivadas» (saem do site; só se apagam a partir daí). */
export async function removeNewsletterYear(year: string) {
  return guarded<{ archived: number }>("newsletter:manage", async () => {
    const key = z.string().regex(/^\d{4}\/\d{2}$/, "Ano inválido").parse(year);
    const all = await db.select().from(schema.newsletter).where(isNull(schema.newsletter.archivedAt));
    const ids = all.filter((n) => academicYearOf(n.sentAt ?? n.createdAt) === key).map((n) => n.id);
    if (ids.length) await db.update(schema.newsletter).set({ archivedAt: new Date() }).where(inArray(schema.newsletter.id, ids));
    // as edições arquivadas não enviam: limpa o que estava na fila
    if (ids.length) await db.delete(schema.newsletterQueue).where(and(inArray(schema.newsletterQueue.newsletterId, ids), eq(schema.newsletterQueue.status, "pending")));
    const [row] = await db.select().from(schema.siteSetting).where(eq(schema.siteSetting.key, YEARS_KEY)).limit(1);
    const cur = Array.isArray(row?.value) ? (row.value as string[]) : [];
    if (cur.includes(key)) {
      const value = cur.filter((y) => y !== key);
      await db.insert(schema.siteSetting).values({ key: YEARS_KEY, value }).onConflictDoUpdate({ target: schema.siteSetting.key, set: { value } });
    }
    revalidatePath("/[locale]/newsletter", "page");
    return { archived: ids.length };
  });
}

/** Repõe uma edição arquivada (volta ao site e ao seu ano letivo). */
export async function restoreIssue(id: string) {
  return guarded("newsletter:manage", async () => {
    idSchema.parse(id);
    await db.update(schema.newsletter).set({ archivedAt: null }).where(eq(schema.newsletter.id, id));
    revalidatePath("/[locale]/newsletter", "page");
  });
}

/** Só se apaga a partir de «Arquivadas». */
export async function deleteIssue(id: string) {
  return guarded("newsletter:manage", async () => {
    idSchema.parse(id);
    const [row] = await db.select().from(schema.newsletter).where(eq(schema.newsletter.id, id));
    if (!row) return;
    if (!row.archivedAt) throw new z.ZodError([{ code: "custom", path: [], message: "Arquiva primeiro (remove o ano letivo); só se apaga a partir de «Arquivadas»" }]);
    await db.delete(schema.newsletter).where(eq(schema.newsletter.id, id));
    await deleteBlob(row.pdfUrl);
  });
}

export type SendChunk = {
  sent: number;
  skipped: number;
  failed: number;
  /** null = acabou por agora (ou não há mais orçamento hoje) */
  next: number | null;
  total: number;
  /** emails que ficam na fila para os próximos dias (limite diário) */
  deferred: number;
};

const sendOpts = z
  .object({
    /** Só estes subscritores (têm de estar ativos e confirmados). Sem isto: todos. */
    subscriberIds: z.array(idSchema).min(1).max(5000).optional(),
    /** Se preenchido, envia mesmo a quem já recebeu (a chave anti-duplicado muda com esta etiqueta). */
    resendTag: z.string().regex(/^[a-z0-9]{4,24}$/).optional(),
  })
  .optional();

/**
 * Envia uma edição respeitando o limite diário do Resend (90 por dia; 10 ficam livres).
 * `cursor` 0 põe os destinatários na fila e envia o primeiro lote; as chamadas seguintes (cursor > 0)
 * só continuam a enviar. O cliente repete enquanto `next !== null`. O que não couber hoje
 * fica na fila e sai nos dias seguintes (cron diário, ou o botão «Continuar envio»).
 */
export async function sendIssueChunk(issueId: string, cursor: number, opts?: z.input<typeof sendOpts>) {
  return guarded<SendChunk>("newsletter:manage", async () => {
    idSchema.parse(issueId);
    const o = sendOpts.parse(opts);
    const [nl] = await db.select().from(schema.newsletter).where(eq(schema.newsletter.id, issueId));
    if (!nl) throw new z.ZodError([{ code: "custom", path: [], message: "Edição não encontrada" }]);
    if (nl.archivedAt) throw new z.ZodError([{ code: "custom", path: [], message: "Edição arquivada: repõe-na para a enviar" }]);

    let added = 0;
    if (cursor === 0) added = (await enqueueIssue(issueId, o ?? {})).queued;
    const r = await processQueueBatch(20, issueId);
    const more = r.remaining > 0 && r.budgetLeft > 0 && !r.quotaHit;
    return { sent: r.sent, skipped: 0, failed: r.failed, next: more ? cursor + 1 : null, total: added, deferred: r.remaining };
  });
}

export type AddSubscribersResult = { added: number; existing: number; unsubscribed: number; invalid: string[] };

const addInput = z.object({ text: z.string().max(200_000), locale: z.enum(["pt", "en"]) });
const EMAIL = z.string().email().max(200);

/**
 * Adiciona subscritores à mão. `text` aceita um email por linha, «Nome, email», ou o CSV exportado
 * (ex.: do Substack): em cada linha procura o campo com «@». Quem já subscreveu é ignorado; quem
 * cancelou a subscrição NÃO é reativado (respeita a vontade da pessoa).
 */
export async function addSubscribers(data: z.input<typeof addInput>) {
  return guarded<AddSubscribersResult>("newsletter:manage", async () => {
    const { text, locale } = addInput.parse(data);
    const found = new Map<string, string>();
    const invalid: string[] = [];
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      const cells = line.split(/[,;\t]/).map((c) => c.trim().replace(/^"|"$/g, ""));
      const emailCell = cells.find((c) => c.includes("@")) ?? (line.includes("@") ? line : "");
      if (!emailCell) {
        if (!/^(email|e-mail|nome|name)\b/i.test(line)) invalid.push(line.slice(0, 60));
        continue;
      }
      const m = emailCell.match(/<([^>]+)>/);
      const email = (m?.[1] ?? emailCell).trim().toLowerCase();
      if (!EMAIL.safeParse(email).success) {
        invalid.push(email.slice(0, 60));
        continue;
      }
      const name = cells.find((c) => c && !c.includes("@")) ?? email.split("@")[0];
      if (!found.has(email)) found.set(email, name.slice(0, 100));
    }
    if (found.size > 1000) throw new z.ZodError([{ code: "custom", path: [], message: "Máximo de 1000 emails de cada vez" }]);

    const existing = await db.select({ email: schema.newsletterSubscriber.email, off: schema.newsletterSubscriber.unsubscribedAt }).from(schema.newsletterSubscriber);
    const known = new Map(existing.map((e) => [e.email, !!e.off]));
    const fresh = [...found].filter(([e]) => !known.has(e));
    for (let i = 0; i < fresh.length; i += 100) {
      await db.insert(schema.newsletterSubscriber).values(
        fresh.slice(i, i + 100).map(([email, name]) => ({ email, name, locale, source: "admin", confirmedAt: new Date(), token: randomBytes(24).toString("base64url") })),
      );
    }
    const dup = [...found.keys()].filter((e) => known.has(e));
    return { added: fresh.length, existing: dup.filter((e) => !known.get(e)).length, unsubscribed: dup.filter((e) => known.get(e)).length, invalid: invalid.slice(0, 10) };
  });
}
