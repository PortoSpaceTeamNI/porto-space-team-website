import { NextResponse } from "next/server";
import { drainOutbox, outboxPending } from "@/lib/email/outbox";
import { pendingCount, processQueueBatch } from "@/lib/newsletter-queue";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Cron diário (Vercel): despacha os emails que ficaram em fila por causa do limite diário do Resend
 * (primeiro os do site: candidaturas, verificações, avisos; depois as newsletters).
 * A Vercel envia `Authorization: Bearer $CRON_SECRET`; sem CRON_SECRET configurado, recusa tudo.
 * Os crons da Vercel só correm no deploy de produção.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Não autorizado", { status: 401 });
  }
  const started = Date.now();
  let sent = 0;
  let failed = 0;
  let outbox = 0;
  while ((await outboxPending()) > 0 && Date.now() - started < 30_000) {
    const r = await drainOutbox(20);
    outbox += r.sent;
    if (r.quotaLeft <= 0 || (r.sent === 0 && r.failed === 0)) break;
  }
  let remaining = await pendingCount();
  while (remaining > 0 && Date.now() - started < 45_000) {
    const r = await processQueueBatch(20);
    sent += r.sent;
    failed += r.failed;
    remaining = r.remaining;
    if (r.budgetLeft <= 0 || r.quotaHit || (r.sent === 0 && r.failed === 0)) break;
  }
  return NextResponse.json({ outbox, sent, failed, remaining, outboxRemaining: await outboxPending() });
}
