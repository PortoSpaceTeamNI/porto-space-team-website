import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { siteUrl } from "@/lib/env";

/**
 * One-click unsubscribe (RFC 8058): os clientes de email (Gmail/Outlook) fazem POST a este URL
 * quando o utilizador carrega em "Cancelar subscrição". O token vem no query string.
 */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get("token");
  if (!token || token.length > 200) return new NextResponse("Pedido inválido", { status: 400 });
  try {
    await db.update(schema.newsletterSubscriber).set({ unsubscribedAt: new Date() }).where(eq(schema.newsletterSubscriber.token, token));
    return new NextResponse("OK", { status: 200 });
  } catch (e) {
    console.error("[newsletter] one-click unsubscribe falhou:", e);
    return new NextResponse("Erro", { status: 500 });
  }
}

/** Quem abrir o link no browser (GET) vai para a página de confirmação, que não cancela sozinha (scanners de email). */
export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return NextResponse.redirect(`${siteUrl()}/pt/newsletter/unsubscribe?token=${encodeURIComponent(token)}`);
}
