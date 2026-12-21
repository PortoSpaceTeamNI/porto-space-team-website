"use client";

import { Loader2, Plus, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NOTIFICATION_EVENTS, type NotificationConfig } from "@/lib/notifications-shared";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { saveNotifications, sendTestNotifications, type TestResult } from "../../_actions/notifications";
import { useAction } from "../../_components/use-action";

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "caixa";

function Chips({ addresses, value, onChange }: { addresses: NotificationConfig["addresses"]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {addresses.map((a) => {
        const on = value.includes(a.id);
        return (
          <button
            key={a.id}
            type="button"
            aria-pressed={on}
            title={a.email}
            onClick={() => onChange(on ? value.filter((x) => x !== a.id) : [...value, a.id])}
            className={cn(
              "min-h-9 rounded-full border px-3 text-sm transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {a.label}
          </button>
        );
      })}
    </div>
  );
}

export function NotificationsManager({ initial, departments }: { initial: NotificationConfig; departments: { slug: string; name: string }[] }) {
  const [cfg, setCfg] = useState(initial);
  const { run, pending } = useAction();
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<TestResult[] | null>(null);

  async function runTest() {
    setTesting(true);
    setResults(null);
    try {
      const r = await sendTestNotifications();
      if (!r.ok) return void toast.error(r.error);
      setResults(r.results);
      const bad = r.results.filter((x) => !x.ok).length;
      if (bad) toast.error(`${bad} envio(s) falharam`);
      else toast.success(`Teste enviado a ${r.results.length} caixas`);
    } catch {
      toast.error("Erro de ligação. Tenta novamente.");
    } finally {
      setTesting(false);
    }
  }

  const setAddress = (id: string, patch: Partial<NotificationConfig["addresses"][number]>) =>
    setCfg((c) => ({ ...c, addresses: c.addresses.map((a) => (a.id === id ? { ...a, ...patch } : a)) }));

  const addAddress = () =>
    setCfg((c) => {
      let id = "nova-caixa";
      for (let n = 2; c.addresses.some((a) => a.id === id); n++) id = `nova-caixa-${n}`;
      return { ...c, addresses: [...c.addresses, { id, label: "Nova caixa", email: "" }] };
    });

  const removeAddress = (id: string) =>
    setCfg((c) => ({
      addresses: c.addresses.filter((a) => a.id !== id),
      routes: Object.fromEntries(Object.entries(c.routes).map(([k, v]) => [k, v.filter((x) => x !== id)])),
      departments: Object.fromEntries(Object.entries(c.departments).map(([k, v]) => [k, v.filter((x) => x !== id)])),
    }));

  return (
    <div className="max-w-3xl space-y-6">
      <Card className="space-y-3 p-5 sm:p-6">
        <div>
          <h2 className="font-semibold">Testar os envios</h2>
          <p className="text-sm text-muted-foreground">Envia agora um email de teste a todas as caixas guardadas, a partir do site, para confirmares que chegam. Guarda primeiro se mudaste alguma.</p>
        </div>
        <Button type="button" variant="outline" disabled={testing} onClick={runTest} className="w-fit">
          {testing ? <Loader2 className="animate-spin" /> : <Send />} Enviar teste a todas as caixas
        </Button>
        {results && (
          <ul className="space-y-1 text-sm">
            {results.map((r) => (
              <li key={r.email} className={r.ok ? "text-foreground" : "text-destructive"}>
                {r.ok ? "✓" : "✕"} {r.email}{r.error ? `: ${r.error}` : ""}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="font-semibold">Caixas de email</h2>
          <p className="text-sm text-muted-foreground">As caixas da equipa. Podes acrescentar, mudar ou remover.</p>
        </div>
        <ul className="space-y-2">
          {cfg.addresses.map((a) => (
            <li key={a.id} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[10rem_1fr_auto]">
              <Input
                aria-label="Nome da caixa"
                value={a.label}
                onChange={(e) => setAddress(a.id, { label: e.target.value })}
                className="col-span-2 sm:col-span-1"
              />
              <Input aria-label="Email" type="email" inputMode="email" value={a.email} placeholder="nome@portospaceteam.pt" onChange={(e) => setAddress(a.id, { email: e.target.value })} />
              <Button type="button" variant="ghost" size="icon" aria-label={`Remover ${a.label}`} onClick={() => removeAddress(a.id)} disabled={cfg.addresses.length <= 1}>
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" size="sm" onClick={addAddress}>
          <Plus /> Acrescentar caixa
        </Button>
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div>
          <h2 className="font-semibold">Quem recebe cada aviso</h2>
          <p className="text-sm text-muted-foreground">Escolhe uma ou mais caixas por ação.</p>
        </div>
        {NOTIFICATION_EVENTS.map((e) => (
          <div key={e.key} className="space-y-2">
            <div>
              <p className="text-sm font-medium">{e.label}</p>
              <p className="text-xs text-muted-foreground">{e.description}</p>
            </div>
            <Chips addresses={cfg.addresses} value={cfg.routes[e.key] ?? []} onChange={(v) => setCfg((c) => ({ ...c, routes: { ...c.routes, [e.key]: v } }))} />
          </div>
        ))}
      </Card>

      <Card className="space-y-5 p-5 sm:p-6">
        <div>
          <h2 className="font-semibold">Avisar também por departamento</h2>
          <p className="text-sm text-muted-foreground">
            Quando alguém se candidata a um departamento (ou marca/cancela entrevista), estas caixas também recebem o aviso.
          </p>
        </div>
        {departments.map((d) => (
          <div key={d.slug} className="space-y-2">
            <p className="text-sm font-medium">{d.name}</p>
            <Chips addresses={cfg.addresses} value={cfg.departments[d.slug] ?? []} onChange={(v) => setCfg((c) => ({ ...c, departments: { ...c.departments, [d.slug]: v } }))} />
          </div>
        ))}
      </Card>

      <div className="sticky bottom-3 flex justify-end">
        <Button
          disabled={pending}
          onClick={() =>
            run(
              () =>
                saveNotifications({
                  ...cfg,
                  addresses: cfg.addresses.map((a) => ({ ...a, id: a.id || slugify(a.label) })),
                }),
              "Notificações guardadas",
            )
          }
        >
          Guardar
        </Button>
      </div>
    </div>
  );
}
