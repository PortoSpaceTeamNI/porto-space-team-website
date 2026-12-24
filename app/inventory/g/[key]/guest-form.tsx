"use client";

import { Check, Loader2, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { enterAsGuest } from "./actions";

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Escolhe o nome numa lista com todos os membros (sem escrever livremente). A pesquisa só filtra a lista. */
export function GuestForm({ guestKey, names }: { guestKey: string; names: string[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const shown = useMemo(() => {
    const n = plain(q.trim());
    return n ? names.filter((x) => plain(x).includes(n)) : names;
  }, [q, names]);

  return (
    <form
      className="w-full space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!picked) return;
        setError("");
        start(async () => {
          const r = await enterAsGuest({ key: guestKey, name: picked }).catch(() => ({ ok: false as const, error: "Erro de ligação. Tenta novamente." }));
          if (!r.ok) return setError(r.error);
          router.replace("/inventory");
          router.refresh();
        });
      }}
    >
      <div>
        <h2 className="font-semibold">Quem és tu?</h2>
        <p className="mt-1 text-xs text-muted-foreground">Escolhe o teu nome na lista. Fica registado nos movimentos (quem tirou, devolveu ou emprestou).</p>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" type="search" placeholder="Procurar o teu nome…" aria-label="Procurar o teu nome" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul role="listbox" aria-label="Membros da equipa" className="max-h-64 overflow-y-auto rounded-xl border">
        {shown.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted-foreground">Nenhum nome encontrado. Se não estás na lista, pede à direção para te adicionar à equipa.</li>}
        {shown.map((n) => {
          const on = picked === n;
          return (
            <li key={n} role="option" aria-selected={on}>
              <button
                type="button"
                onClick={() => setPicked(n)}
                className={cn("flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm transition-colors", on ? "bg-primary/10 font-medium text-primary" : "hover:bg-muted")}
              >
                {n}
                {on && <Check className="size-4 shrink-0" />}
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" className="w-full" disabled={pending || !picked}>
        {pending && <Loader2 className="animate-spin" />} {picked ? `Entrar como ${picked.split(" ")[0]}` : "Escolhe o teu nome"}
      </Button>
    </form>
  );
}
