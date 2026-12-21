import Link from "next/link";
import { getDepartments } from "@/lib/data";
import { AuthCard } from "../_components/auth-card";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Criar conta" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  const departments = await getDepartments().catch(() => []);
  return (
    <AuthCard title="Criar conta" description="O acesso ao painel é só por convite. Usa o email para o qual foste convidado e confirma-o depois.">
      <RegisterForm initialEmail={email ?? ""} departments={departments.map((d) => ({ id: d.id, name: d.name.pt }))} />
      <p className="text-center text-sm text-muted-foreground">
        Já tens conta?{" "}
        <Link href="/admin/sign-in" className="font-medium text-foreground underline-offset-4 hover:underline">
          Entrar
        </Link>
      </p>
    </AuthCard>
  );
}
