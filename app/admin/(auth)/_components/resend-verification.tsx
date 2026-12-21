"use client";

import { useState } from "react";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function ResendVerificationButton({ email, variant = "outline" }: { email: string; variant?: "outline" | "secondary" | "default" }) {
  const [pending, setPending] = useState(false);
  const [cooldown, setCooldown] = useState(false);

  async function resend() {
    setPending(true);
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/admin/sign-in" });
    setPending(false);
    if (error) {
      toast.error(error.message ?? "Não foi possível reenviar o email.");
      return;
    }
    toast.success("Email de verificação reenviado. Verifica também o spam.");
    setCooldown(true);
    setTimeout(() => setCooldown(false), 30_000);
  }

  return (
    <Button type="button" variant={variant} className="w-full" onClick={resend} disabled={pending || cooldown || !email}>
      {pending ? <Loader2 className="animate-spin" /> : <MailCheck />}
      {cooldown ? "Email enviado" : "Reenviar email de verificação"}
    </Button>
  );
}
