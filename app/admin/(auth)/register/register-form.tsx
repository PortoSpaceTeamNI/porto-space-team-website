"use client";

import { useState } from "react";
import { AlertCircle, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { authClient } from "@/lib/auth-client";
import { ResendVerificationButton } from "../_components/resend-verification";

const NONE = "__none";

export function RegisterForm({ departments, initialEmail = "" }: { departments: { id: string; name: string }[]; initialEmail?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [departmentId, setDepartmentId] = useState(NONE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [domains, setDomains] = useState<string[] | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setDomains(null);
    if (password.length < 8) {
      setError("A palavra-passe deve ter pelo menos 8 caracteres.");
      return;
    }
    setLoading(true);
    const { error } = await authClient.signUp.email({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      ...(departmentId !== NONE ? { departmentId } : {}),
    });
    setLoading(false);
    if (error) {
      const msg = error.message ?? "";
      if (msg.includes("EMAIL_DOMAIN_NOT_ALLOWED")) {
        setDomains(msg.split(":")[1]?.split(",").filter(Boolean) ?? []);
      } else if (msg.includes("INVITE_REQUIRED")) {
        setError("Não existe um convite ativo para este email. Pede a um owner para te convidar.");
      } else if (/exist/i.test(msg) || /USER_ALREADY_EXISTS/.test(error.code ?? "")) {
        setError("Já existe uma conta com este email. Tenta entrar ou reenviar o email de verificação.");
      } else {
        setError(msg || "Não foi possível criar a conta.");
      }
      return;
    }
    setDone(true);
  }

  if (done) {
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
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Nome</Label>
        <Input id="name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email institucional</Label>
        <Input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@up.pt" />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">Palavra-passe</Label>
        <Input id="password" type="password" required minLength={8} maxLength={64} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <p className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
      </div>
      {departments.length > 0 && (
        <div className="space-y-2">
          <Label>Departamento (opcional)</Label>
          <Select value={departmentId} onValueChange={setDepartmentId}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Nenhum</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {domains && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Domínio de email não permitido</AlertTitle>
          <AlertDescription>
            Só é possível registar com emails terminados em{" "}
            {domains.map((d, i) => (
              <span key={d}>
                <strong>@{d}</strong>
                {i < domains.length - 2 ? ", " : i === domains.length - 2 ? " ou " : ""}
              </span>
            ))}
            .
          </AlertDescription>
        </Alert>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button type="submit" className="w-full" disabled={loading}>
        {loading && <Loader2 className="animate-spin" />} Criar conta
      </Button>
    </form>
  );
}
