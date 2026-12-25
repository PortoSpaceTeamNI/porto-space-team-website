"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { ResendVerificationButton } from "../../admin/(auth)/_components/resend-verification";

type ErrorKind = "invalid" | "unverified" | "unapproved" | "other";

export function SignInForm({ next }: { next: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ kind: ErrorKind; message?: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { error } = await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
      if (error) {
        const raw = `${error.code ?? ""} ${error.message ?? ""}`.toUpperCase();
        const kind: ErrorKind = raw.includes("ACCOUNT_NOT_APPROVED")
          ? "unapproved"
          : raw.includes("EMAIL_NOT_VERIFIED") || raw.includes("NOT VERIFIED")
            ? "unverified"
            : raw.includes("INVALID")
              ? "invalid"
              : "other";
        setError({ kind, message: error.message });
        setLoading(false);
        return;
      }
    } catch {
      setError({ kind: "other", message: "Sem ligação. Tenta novamente." });
      setLoading(false);
      return;
    }
    router.push(next);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Palavra-passe</Label>
          <Link href="/admin/forgot-password" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Esqueci-me da palavra-passe
          </Link>
        </div>
        <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" />
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>
            {error.kind === "unverified" && "Email por verificar"}
            {error.kind === "unapproved" && "Conta a aguardar aprovação"}
            {error.kind === "invalid" && "Credenciais inválidas"}
            {error.kind === "other" && "Não foi possível entrar"}
          </AlertTitle>
          <AlertDescription>
            {error.kind === "unverified" && "Confirma o teu email através do link que te enviámos. Enviámos um novo email agora; podes pedir outro abaixo."}
            {error.kind === "unapproved" && "O teu email está confirmado, mas um administrador ainda tem de aprovar o teu acesso."}
            {error.kind === "invalid" && "Email ou palavra-passe incorretos."}
            {error.kind === "other" && (error.message ?? "Tenta novamente dentro de instantes.")}
          </AlertDescription>
        </Alert>
      )}
      {error?.kind === "unverified" && <ResendVerificationButton email={email.trim().toLowerCase()} />}

      <Button type="submit" className="h-11 w-full" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />} Entrar
      </Button>
    </form>
  );
}
