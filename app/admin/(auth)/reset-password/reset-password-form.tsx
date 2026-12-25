"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, KeyRound, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "../_components/auth-card";

export function ResetPasswordForm({ token }: { token?: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [invalid, setInvalid] = useState(!token);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    if (password.length < 8) return setError("A palavra-passe deve ter pelo menos 8 caracteres.");
    if (password !== confirm) return setError("As palavras-passe não coincidem.");
    setLoading(true);
    setError(null);
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setLoading(false);
    if (!error) return setDone(true);
    if (/TOKEN/i.test(`${error.code ?? ""} ${error.message ?? ""}`)) return setInvalid(true);
    setError(error.message ?? "Não foi possível redefinir. Tenta novamente.");
  }

  if (done)
    return (
      <AuthCard title="Palavra-passe alterada" icon={<CheckCircle2 />} description="Já podes entrar com a nova palavra-passe. Os outros dispositivos foram desligados.">
        <Button asChild className="w-full">
          <Link href="/admin/sign-in">Ir para o login</Link>
        </Button>
      </AuthCard>
    );

  if (invalid)
    return (
      <AuthCard title="Link inválido ou expirado" icon={<XCircle />} description="O link já foi usado ou passou 1 hora. Pede um novo.">
        <Button asChild className="w-full">
          <Link href="/admin/forgot-password">Pedir novo link</Link>
        </Button>
      </AuthCard>
    );

  return (
    <AuthCard title="Nova palavra-passe" icon={<KeyRound />} description="Escolhe uma palavra-passe com 8 a 64 caracteres.">
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="password">Nova palavra-passe</Label>
          <Input id="password" type="password" autoComplete="new-password" required minLength={8} maxLength={64} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Repetir palavra-passe</Label>
          <Input id="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={64} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="w-full" disabled={loading}>
          {loading && <Loader2 className="animate-spin" />} Guardar palavra-passe
        </Button>
      </form>
    </AuthCard>
  );
}
