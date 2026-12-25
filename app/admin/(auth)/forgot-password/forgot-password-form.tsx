"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { error } = await authClient.requestPasswordReset({ email: email.trim().toLowerCase(), redirectTo: "/admin/reset-password" });
    setLoading(false);
    if (error && error.status === 429) return setError("Demasiados pedidos. Tenta novamente dentro de alguns minutos.");
    // mesma resposta exista ou não a conta
    setSent(true);
  }

  if (sent)
    return (
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
          <MailCheck className="mt-0.5 size-4 shrink-0 text-primary" />
          <p>Se existir uma conta com esse email, enviámos um link para redefinires a palavra-passe. Verifica também o spam. O link é válido durante 1 hora.</p>
        </div>
        <Button asChild variant="outline" className="w-full">
          <Link href="/admin/sign-in">Voltar ao login</Link>
        </Button>
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@up.pt" />
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />} Enviar link
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        <Link href="/admin/sign-in" className="font-medium text-foreground underline-offset-4 hover:underline">
          Voltar ao login
        </Link>
      </p>
    </form>
  );
}
