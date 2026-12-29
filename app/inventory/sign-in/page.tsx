import { ThemeToggle } from "@/components/site/theme-toggle";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, googleEnabled } from "@/lib/auth";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import mark from "@/public/logo-black.png";
import { safeInventoryPath } from "../_lib/next-path";
import { GoogleButton } from "./google-button";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Entrar" };

/** Erros que chegam pelo endereço: do QR da sala e do Google (lib/auth.ts). */
const ERRORS: Record<string, string> = {
  qr: "Este QR já não é válido. Lê o que está afixado na sala ou pede o novo a um admin. Se tens conta, entra aqui.",
  account_not_linked: "Este email já tem conta no site: entra com o email e a palavra-passe.",
  use_password: "Este email tem um convite para o site: cria a conta com o convite e entra com a palavra-passe.",
  email_not_verified: "O Google ainda não confirmou este email. Usa outra conta.",
  access_denied: "Cancelaste a entrada com o Google.",
};

export default async function InventorySignInPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; switch?: string }> }) {
  const { next, error, switch: change } = await searchParams;
  const target = safeInventoryPath(next);
  const session = await auth.api.getSession({ headers: await headers() });
  // quem entrou com o Google pode trocar aqui para a conta do site
  const switching = change === "1" && session?.user.role === "google";
  if (session && !switching) redirect(session.user.approvalStatus === "APPROVED" ? target : "/admin/pending");

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4 py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <ThemeToggle label="Alternar tema claro/escuro" className="absolute right-3 top-3 z-10 rounded-full" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklab,var(--primary)_18%,transparent),transparent)]"
      />
      <div className="relative mb-8 flex flex-col items-center gap-3 text-center">
        <Image src={mark} alt="" className="size-14 object-contain" priority />
        <div>
          <h1 className="text-2xl font-semibold tracking-[0.06em]">INVENTARIUS</h1>
          <p className="eyebrow mt-1">Porto Space Team</p>
        </div>
      </div>
      <div className="surface relative w-full max-w-sm space-y-5 p-6 shadow-sm">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">Entrar no inventário</h2>
          <p className="text-sm text-muted-foreground">
            {switching ? "Para remover, usa a tua conta do site ou a que te convidaram a criar para o inventário." : "Usa a conta da equipa ou a que te convidaram a criar para o inventário."}
          </p>
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{(Object.hasOwn(ERRORS, error) && ERRORS[error]) || "Não foi possível entrar com o Google. Tenta outra vez."}</AlertDescription>
          </Alert>
        )}
        <SignInForm next={target} />
        {googleEnabled() && !switching && <GoogleButton next={target} />}
        <p className="text-center text-sm text-muted-foreground">
          Recebeste um convite?{" "}
          <Link href="/inventory/register" className="font-medium text-foreground underline-offset-4 hover:underline">
            Criar conta
          </Link>
        </p>
      </div>
      <p className="relative mt-8 text-xs text-muted-foreground">Inventário interno · Porto Space Team</p>
    </div>
  );
}
