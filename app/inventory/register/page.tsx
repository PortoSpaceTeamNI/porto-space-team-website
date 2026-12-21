import Link from "next/link";
import { InventoryAuthShell } from "../_components/auth-shell";
import { RegisterForm } from "./register-form";

export const metadata = { title: "Criar conta" };

export default async function InventoryRegisterPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <InventoryAuthShell title="Criar conta" description="O acesso é só por convite. Usa o email para o qual foste convidado e confirma-o depois.">
      <RegisterForm initialEmail={email ?? ""} />
      <p className="text-center text-sm text-muted-foreground">
        Já tens conta?{" "}
        <Link href="/inventory/sign-in" className="font-medium text-foreground underline-offset-4 hover:underline">
          Entrar
        </Link>
      </p>
    </InventoryAuthShell>
  );
}
