"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "../_components/auth-card";

export function VerifyEmailResult({ token }: { token?: string }) {
  const [state, setState] = useState<"loading" | "ok" | "error">(token ? "loading" : "error");
  const started = useRef(false);

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    authClient
      .verifyEmail({ query: { token } })
      // só é sucesso se o servidor o confirmar explicitamente
      .then(({ data, error }) => setState(!error && data?.status === true ? "ok" : "error"))
      .catch(() => setState("error"));
  }, [token]);

  if (state === "loading")
    return (
      <AuthCard title="A verificar o teu email…" icon={<Loader2 className="animate-spin" />} />
    );

  if (state === "ok")
    return (
      <AuthCard
        title="Email confirmado"
        icon={<CheckCircle2 />}
        description="O teu email está verificado. Um administrador tem de aprovar o teu acesso — receberás um email quando isso acontecer."
      >
        <Button asChild className="w-full">
          <Link href="/admin/sign-in">Ir para o login</Link>
        </Button>
      </AuthCard>
    );

  return (
    <AuthCard
      title="Link inválido ou expirado"
      icon={<XCircle />}
      description="Não foi possível verificar o email. Tenta entrar com a tua conta: reenviamos-te um novo link."
    >
      <Button asChild className="w-full">
        <Link href="/admin/sign-in">Ir para o login</Link>
      </Button>
    </AuthCard>
  );
}
