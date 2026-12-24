import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { db, schema } from "@/db";
import { auth } from "@/lib/auth";
import { guestKeyValid } from "@/lib/inventory/guest";
import mark from "@/public/logo-black.png";
import { GuestForm } from "./guest-form";

export const metadata = { title: "Entrar", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Entrada por link/QR com chave (sem conta). Qualquer chave errada ou desligada mostra o mesmo aviso. */
export default async function GuestEntryPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const session = await auth.api.getSession({ headers: await headers() });
  if (session && session.user.approvalStatus === "APPROVED") redirect("/inventory");

  const valid = await guestKeyValid(key);
  const names = valid
    ? (await db.select({ name: schema.teamMember.name }).from(schema.teamMember).where(eq(schema.teamMember.visible, true)).orderBy(asc(schema.teamMember.name))).map((m) => m.name)
    : [];

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <ThemeToggle label="Alternar tema claro/escuro" className="absolute right-3 top-3 z-10 rounded-full" />
      <div className="relative mb-8 flex flex-col items-center gap-3 text-center">
        <Image src={mark} alt="" className="size-14 object-contain" priority />
        <div>
          <h1 className="text-2xl font-semibold tracking-[0.06em]">INVENTARIUS</h1>
          <p className="eyebrow mt-1">Porto Space Team</p>
        </div>
      </div>
      <div className="surface w-full max-w-sm p-6">
        {valid ? (
          <GuestForm guestKey={key} names={names} />
        ) : (
          <div className="space-y-2 text-center">
            <h2 className="font-semibold">Este link já não é válido</h2>
            <p className="text-sm text-muted-foreground">Pede um link novo (ou lê o QR atualizado) a alguém da direção. Se tens conta, entra por aqui:</p>
            <Link href="/inventory/sign-in" className="text-sm font-medium text-primary underline-offset-4 hover:underline">Entrar com conta</Link>
          </div>
        )}
      </div>
    </div>
  );
}
