import { ThemeToggle } from "@/components/site/theme-toggle";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import mark from "@/public/logo-black.png";
import { safeInventoryPath } from "../_lib/next-path";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Entrar" };

export default async function InventorySignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = safeInventoryPath(next);
  const session = await auth.api.getSession({ headers: await headers() });
  if (session) redirect(session.user.approvalStatus === "APPROVED" ? target : "/admin/pending");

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
          <p className="text-sm text-muted-foreground">Usa a conta da equipa ou a que te convidaram a criar para o inventário.</p>
        </div>
        <SignInForm next={target} />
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
