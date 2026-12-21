"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { InventoryAuthShell } from "../_components/auth-shell";

export function InventoryVerify({ token }: { token?: string }) {
  const [state, setState] = useState<"confirm" | "loading" | "ok" | "error">(token ? "confirm" : "error");
  const started = useRef(false);

  // Só corre com um clique: scanners de email abrem os links e gastavam o token.
  function confirm() {
    if (!token || started.current) return;
    started.current = true;
    setState("loading");
    authClient
      .verifyEmail({ query: { token } })
      .then(({ data, error }) => setState(!error && data?.status === true ? "ok" : "error"))
      .catch(() => setState("error"))
      .finally(() => {
        started.current = false;
      });
  }

  if (state === "confirm")
    return (
      <InventoryAuthShell title="Confirmar o teu email" description="Carrega no botão para confirmar que este email é teu.">
        <Button className="h-11 w-full" onClick={confirm}>Confirmar email</Button>
      </InventoryAuthShell>
    );
  if (state === "loading")
    return (
      <InventoryAuthShell title="A verificar o teu email…">
        <Loader2 className="mx-auto animate-spin" />
      </InventoryAuthShell>
    );
  if (state === "ok")
    return (
      <InventoryAuthShell title="Email confirmado" description="Já podes entrar no inventário com o teu email e palavra-passe.">
        <Button asChild className="h-11 w-full"><Link href="/inventory/sign-in">Entrar</Link></Button>
      </InventoryAuthShell>
    );
  return (
    <InventoryAuthShell
      title="Link inválido ou expirado"
      description="O link pode já ter sido usado ou ter expirado. Se já confirmaste, basta entrar; senão, tenta entrar e enviamos-te um novo link."
    >
      <Button asChild className="h-11 w-full"><Link href="/inventory/sign-in">Ir para o login</Link></Button>
    </InventoryAuthShell>
  );
}
