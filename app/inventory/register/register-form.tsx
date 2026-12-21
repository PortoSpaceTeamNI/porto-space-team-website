"use client";

import { useState } from "react";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { ResendVerificationButton } from "../../admin/(auth)/_components/resend-verification";

export function RegisterForm({ initialEmail = "" }: { initialEmail?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("A palavra-passe deve ter pelo menos 8 caracteres.");
    setLoading(true);
    const { error } = await authClient.signUp
      .email({ name: name.trim(), email: email.trim().toLowerCase(), password })
      .catch(() => ({ error: { message: "Sem ligação. Tenta novamente.", code: "" } }));
    setLoading(false);
    if (error) {
      const msg = error.message ?? "";
      if (msg.includes("EMAIL_DOMAIN_NOT_ALLOWED") || msg.includes("INVITE_REQUIRED"))
        setError("Não existe um convite ativo para este email. Pede a um administrador para te convidar.");
      else if (/exist/i.test(msg) || /USER_ALREADY_EXISTS/.test(error.code ?? ""))
        setError("Já existe uma conta com este email. Tenta entrar ou reenviar o email de verificação.");
      else setError(msg || "Não foi possível criar a conta.");
      return;
    }
    setDone(true);
  }

  if (done)
    return (
      <div className="space-y-4">
        <Alert>
          <MailCheck />
          <AlertTitle>Verifica o teu email</AlertTitle>
          <AlertDescription>
            Enviámos um link de confirmação para <strong>{email}</strong>. Se não o vires, verifica o spam.
          </AlertDescription>
        </Alert>
        <ResendVerificationButton email={email.trim().toLowerCase()} />
      </div>
    );

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Nome</Label>
        <Input id="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="h-11" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="h-11" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Palavra-passe</Label>
        <Input id="password" type="password" required minLength={8} maxLength={64} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-11" />
        <p className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
      </div>
      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" className="h-11 w-full" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />} Criar conta
      </Button>
    </form>
  );
}
