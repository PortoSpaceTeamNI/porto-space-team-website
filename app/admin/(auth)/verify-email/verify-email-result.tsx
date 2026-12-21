"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, MailCheck, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "../_components/auth-card";

export function VerifyEmailResult({ token }: { token?: string }) {
  const [state, setState] = useState<"confirm" | "loading" | "ok" | "error">(token ? "confirm" : "error");
  const started = useRef(false);

  // A verificação só corre com um clique: scanners de email (Safe Links, antivírus) abrem os links
  // e gastavam o token antes de a pessoa lá chegar ("link expirado").
  function confirm() {
    if (!token || started.current) return;
    started.current = true;
    setState("loading");
    authClient
      .verifyEmail({ query: { token } })
      // só é sucesso se o servidor o confirmar explicitamente
      .then(({ data, error }) => setState(!error && data?.status === true ? "ok" : "error"))
      .catch(() => setState("error"))
      .finally(() => {
        started.current = false;
      });
  }

  if (state === "confirm")
    return (
      <AuthCard title="Confirmar o teu email" icon={<MailCheck />} description="Carrega no botão para confirmar que este email é teu.">
        <Button className="w-full" onClick={confirm}>
          Confirmar email
        </Button>
      </AuthCard>
    );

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
      description="Não foi possível verificar o email (o link pode já ter sido usado ou ter expirado). Se já confirmaste, basta entrar; senão, tenta entrar e reenviamos-te um novo link."
    >
      <Button asChild className="w-full">
        <Link href="/admin/sign-in">Ir para o login</Link>
      </Button>
    </AuthCard>
  );
}
