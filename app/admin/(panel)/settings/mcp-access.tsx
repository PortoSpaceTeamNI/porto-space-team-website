"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, KeyRound, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { createMcpToken, revokeMcpToken, setMcpEnabled } from "../../_actions/mcp";
import { ConfirmDialog } from "../../_components/confirm-dialog";

export type McpTokenRow = { id: string; name: string; prefix: string; owner: string; mine: boolean; createdAt: string; lastUsedAt: string | null };

const fmt = (iso: string) => new Date(iso).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" });

export function McpAccess({ enabled, tokens, endpoint, isOwner }: { enabled: boolean; tokens: McpTokenRow[]; endpoint: string; isOwner: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [on, setOn] = useState(enabled);
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const cmd = (t: string) => `claude mcp add --transport http pst ${endpoint} --header "Authorization: Bearer ${t}"`;

  function copy(text: string, key: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(null), 1500);
    });
  }

  return (
    <section className="mt-10 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="text-lg font-semibold">Claude (MCP)</h2>
          <p className="text-sm text-muted-foreground">
            Liga o Claude ao site. Contas Admin e Superadmin podem pedir-lhe tudo o que fazem no painel (editar conteúdo, textos, patrocinadores, candidaturas, entrevistas, newsletter…), e qualquer conta pode usar o inventário. Cada token tem as permissões da conta que o criou, e as ações ficam registadas em nome dela. Apagar e enviar em massa exigem confirmação.
          </p>
        </div>
        <label className="flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm">
          <Switch
            checked={on}
            disabled={pending}
            onCheckedChange={(v) => {
              setOn(v);
              start(async () => {
                const r = await setMcpEnabled(v).catch(() => ({ ok: false as const, error: "Erro de ligação." }));
                if (!r.ok) {
                  setOn(!v);
                  return void toast.error(r.error);
                }
                toast.success(v ? "MCP ativado" : "MCP desativado (todos os tokens deixam de funcionar)");
                router.refresh();
              });
            }}
          />
          <span className="font-medium">{on ? "Ativo" : "Desativado"}</span>
        </label>
      </div>

      <div className="rounded-xl border bg-muted/30 p-3 text-sm">
        <div className="text-xs text-muted-foreground">Endereço do servidor</div>
        <div className="mt-1 flex items-center gap-2">
          <code className="min-w-0 flex-1 truncate">{endpoint}</code>
          <Button size="icon-sm" variant="ghost" aria-label="Copiar" onClick={() => copy(endpoint, "ep")}>{copied === "ep" ? <Check /> : <Copy />}</Button>
        </div>
      </div>

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await createMcpToken({ name }).catch(() => ({ ok: false as const, error: "Erro de ligação." }));
            if (!r.ok) return void toast.error(r.error);
            setFresh(r.token);
            setName("");
            router.refresh();
          });
        }}
      >
        <Input required placeholder="Nome do token (ex.: Portátil do Pedro)" value={name} onChange={(e) => setName(e.target.value)} className="sm:max-w-sm" />
        <Button type="submit" disabled={pending || !name}>{pending ? <Loader2 className="animate-spin" /> : <KeyRound />} Criar token</Button>
      </form>

      {fresh && (
        <div className="space-y-2 rounded-xl border border-primary/40 bg-primary/5 p-3 text-sm">
          <p className="font-medium">Copia já: este token não volta a ser mostrado.</p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 break-all">{fresh}</code>
            <Button size="icon-sm" variant="ghost" aria-label="Copiar token" onClick={() => copy(fresh, "tok")}>{copied === "tok" ? <Check /> : <Copy />}</Button>
          </div>
          <p className="text-xs text-muted-foreground">No Claude Code, corre:</p>
          <div className="flex items-start gap-2">
            <code className="min-w-0 flex-1 break-all rounded bg-muted p-2 text-xs">{cmd(fresh)}</code>
            <Button size="icon-sm" variant="ghost" aria-label="Copiar comando" onClick={() => copy(cmd(fresh), "cmd")}>{copied === "cmd" ? <Check /> : <Copy />}</Button>
          </div>
          <Button size="sm" variant="outline" onClick={() => setFresh(null)}>Já copiei</Button>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-medium text-muted-foreground">Tokens ativos ({tokens.length})</h3>
        {tokens.length === 0 && <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Ainda não há tokens.</p>}
        {tokens.map((t) => (
          <Card key={t.id} className="flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{t.name} <span className="font-normal text-muted-foreground">· {t.owner}</span></div>
              <div className="text-xs text-muted-foreground">
                <code>{t.prefix}…</code> · criado {fmt(t.createdAt)} · {t.lastUsedAt ? `usado ${fmt(t.lastUsedAt)}` : "nunca usado"}
              </div>
            </div>
            {(t.mine || isOwner) && (
              <ConfirmDialog
                destructive
                title={`Revogar "${t.name}"?`}
                description="O Claude que usa este token deixa de ter acesso imediatamente."
                confirmLabel="Revogar"
                onConfirm={() => start(async () => {
                  const r = await revokeMcpToken({ id: t.id }).catch(() => ({ ok: false as const, error: "Erro de ligação." }));
                  if (!r.ok) return void toast.error(r.error);
                  toast.success("Token revogado");
                  router.refresh();
                })}
                trigger={<Button size="icon-sm" variant="ghost" aria-label="Revogar"><Trash2 /></Button>}
              />
            )}
          </Card>
        ))}
      </div>
    </section>
  );
}
