"use client";

import { Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { enterAsGuest } from "./actions";

export function GuestForm({ guestKey, names }: { guestKey: string; names: string[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  return (
    <form
      className="w-full space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        start(async () => {
          const r = await enterAsGuest({ key: guestKey, name }).catch(() => ({ ok: false as const, error: "Erro de ligação. Tenta novamente." }));
          if (!r.ok) return setError(r.error);
          router.replace("/inventory");
          router.refresh();
        });
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="guest-name">O teu nome</Label>
        <Input id="guest-name" list="guest-names" autoComplete="name" required minLength={3} maxLength={60} placeholder="Nome e apelido" value={name} onChange={(e) => setName(e.target.value)} />
        <datalist id="guest-names">
          {names.map((n) => <option key={n} value={n} />)}
        </datalist>
        <p className="text-xs text-muted-foreground">Fica registado nos movimentos (quem tirou, devolveu ou emprestou). Começa a escrever e escolhe da lista da equipa.</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending || name.trim().length < 3}>
        {pending && <Loader2 className="animate-spin" />} Entrar no inventário
      </Button>
    </form>
  );
}
