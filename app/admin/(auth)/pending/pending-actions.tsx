"use client";

import { useRouter } from "next/navigation";
import { LogOut, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { ResendVerificationButton } from "../_components/resend-verification";

export function PendingActions({ email, verified }: { email: string; verified: boolean }) {
  const router = useRouter();
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        Sessão iniciada como <strong className="text-foreground">{email}</strong>
      </p>
      <Button className="w-full" onClick={() => router.refresh()}>
        <RefreshCw /> Verificar novamente
      </Button>
      {!verified && <ResendVerificationButton email={email} />}
      <Button
        variant="ghost"
        className="w-full"
        onClick={async () => {
          await authClient.signOut();
          router.push("/admin/sign-in");
          router.refresh();
        }}
      >
        <LogOut /> Terminar sessão
      </Button>
    </div>
  );
}
