import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@/db/schema";
import { auth } from "@/lib/auth";
import { canUseAdminPanel } from "@/lib/authz";
import { AuthCard } from "../_components/auth-card";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Entrar" };

export default async function SignInPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  // uma conta só de inventário (ex.: Google) pode querer trocar aqui para a conta do site
  if (session && canUseAdminPanel(session.user.role as Role)) redirect(session.user.approvalStatus === "APPROVED" ? "/admin" : "/admin/pending");

  return (
    <AuthCard title="Entrar no painel" description="Usa o teu email @up.pt ou @portospaceteam.pt.">
      <SignInForm />
      <p className="text-center text-sm text-muted-foreground">
        Ainda não tens conta?{" "}
        <Link href="/admin/register" className="font-medium text-foreground underline-offset-4 hover:underline">
          Criar conta com convite
        </Link>
      </p>
    </AuthCard>
  );
}
