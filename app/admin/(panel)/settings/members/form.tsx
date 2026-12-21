"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { AccessLevel, MemberAccess } from "@/lib/authz";
import { cn } from "@/lib/utils";
import { saveMemberAccess } from "../../../_actions/member-access";
import { useAction } from "../../../_components/use-action";

const LEVELS: { key: AccessLevel; label: string }[] = [
  { key: "hidden", label: "Escondido" },
  { key: "view", label: "Só ver" },
  { key: "edit", label: "Ver e editar" },
];

export function MemberAccessForm({ initial, modules }: { initial: MemberAccess; modules: { key: keyof MemberAccess; label: string; description: string; levels?: AccessLevel[] }[] }) {
  const [v, setV] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const { run, pending } = useAction();
  const dirty = modules.some((m) => v[m.key] !== saved[m.key]);
  return (
    <form
      className="max-w-3xl space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await saveMemberAccess(v);
          if (r.ok) setSaved(v);
          return r;
        }, "Acesso dos membros guardado");
      }}
    >
      <Card className="divide-y p-0">
        {modules.map((m) => (
          <div key={m.key} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-medium">{m.label}</p>
              <p className="text-sm text-muted-foreground">{m.description}</p>
            </div>
            <div role="radiogroup" aria-label={m.label} className="inline-flex shrink-0 rounded-full border p-0.5">
              {LEVELS.filter((l) => !m.levels || m.levels.includes(l.key)).map((l) => (
                <button
                  key={l.key}
                  type="button"
                  role="radio"
                  aria-checked={v[m.key] === l.key}
                  onClick={() => setV((s) => ({ ...s, [m.key]: l.key }))}
                  className={cn("rounded-full px-3 py-1.5 text-sm transition-colors", v[m.key] === l.key ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </Card>
      <p className="text-xs text-muted-foreground">
        Atenção: Candidaturas, Contactos e Emails têm dados pessoais dos candidatos. «Só ver» mostra a página mas bloqueia qualquer alteração (também no servidor).
        Utilizadores e «Acesso dos membros» são sempre só do Superadmin (permitiam um membro dar-se mais poderes), e apagar candidaturas também.
      </p>
      <div className="sticky bottom-4 flex items-center gap-3 rounded-2xl border bg-background/90 p-3 shadow-lg backdrop-blur">
        <Button type="submit" disabled={pending || !dirty}>Guardar</Button>
        <span className="text-sm text-muted-foreground">{dirty ? "Tens alterações por guardar." : "Tudo guardado."}</span>
      </div>
    </form>
  );
}
