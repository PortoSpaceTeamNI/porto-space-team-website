"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Download, ExternalLink, KeyRound, Loader2, MailPlus, RefreshCw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { rotateInventoryGuestKey, setInventoryGuestEnabled } from "../../_actions/inventory-guest";
import { inviteInventoryUser, removeInventoryUser, resendInventoryInvite, revokeInventoryInvite } from "../../_actions/inventory-access";
import { ROLE_LABELS } from "@/lib/authz";
import type { Role } from "@/db/schema";
import { ConfirmDialog } from "../../_components/confirm-dialog";

export type InvAccessUser = { id: string; name: string; email: string; verified: boolean; role: Role; siteUser: boolean };
export type InvAccessInvite = { id: string; email: string; expiresAt: string };

export type InvGuestLink = { enabled: boolean; url: string; qr: string; preview: boolean };

export function InventoryAccess({ users, invites, guest, google }: { users: InvAccessUser[]; invites: InvAccessInvite[]; guest: InvGuestLink | null; google: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [email, setEmail] = useState("");

  function act(fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string, after?: () => void) {
    start(async () => {
      const r = await fn().catch(() => ({ ok: false, error: "Erro de ligação. Tenta novamente." }));
      if (!r.ok) return void toast.error(r.error ?? "Erro");
      toast.success(okMsg);
      after?.();
      router.refresh();
    });
  }

  return (
    <section className="mt-10 space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Acesso ao inventário</h2>
        <p className="text-sm text-muted-foreground">
          Contas que só abrem o inventário (<code className="rounded bg-muted px-1">/inventory</code>, ou <code className="rounded bg-muted px-1">/inventarius</code>), no telemóvel ou no computador, sem acesso ao painel. Aceitam qualquer email.
          Quem já tem conta Membro, Admin ou Superadmin entra no inventário com essa mesma conta.{" "}
          {google
            ? "Também se pode entrar com qualquer conta Google, para adicionar, editar, tirar, mover, pedir emprestado e reservar, mas não para remover."
            : "O botão «Entrar com o Google» ainda não aparece: faltam as credenciais do Google (ver README, Inventário)."}
        </p>
      </div>

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          act(() => inviteInventoryUser({ email }), "Convite enviado", () => setEmail(""));
        }}
      >
        <Input type="email" required placeholder="email@exemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} className="sm:max-w-sm" />
        <Button type="submit" disabled={pending || !email}>
          {pending ? <Loader2 className="animate-spin" /> : <MailPlus />} Convidar para o inventário
        </Button>
        <Button asChild variant="outline">
          <a href="/inventory" target="_blank" rel="noopener noreferrer"><ExternalLink /> Abrir inventário</a>
        </Button>
      </form>

      <Card className="space-y-4 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 font-medium"><KeyRound className="size-4 text-primary" /> QR da sala (só para ver)</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Para afixar na sala. Quem o ler entra logo no inventário, sem conta, e só pode ver: não fica nada no histórico e os nomes de quem tem coisas emprestadas ou reservadas não aparecem.
              Para tirar, pedir emprestado ou editar, o site pede para entrar.
            </p>
          </div>
          <Switch
            checked={!!guest?.enabled}
            disabled={pending}
            aria-label="Ativar o QR da sala"
            onCheckedChange={(v) => act(() => setInventoryGuestEnabled({ enabled: v }), v ? "QR ativo" : "QR desligado")}
          />
        </div>
        {guest?.enabled ? (
          <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={guest.qr} alt="QR para ver o inventário" className="size-36 rounded-xl border bg-white p-2" />
            <div className="min-w-0 space-y-2">
              <Input readOnly value={guest.url} onFocus={(e) => e.currentTarget.select()} aria-label="Link do QR" />
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(guest.url).then(() => toast.success("Link copiado"))}>
                  <Copy /> Copiar link
                </Button>
                <Button asChild size="sm" variant="outline">
                  <a href={guest.qr} download="inventario-qr.png"><Download /> Descarregar QR</a>
                </Button>
                <ConfirmDialog
                  destructive
                  title="Gerar um link novo?"
                  description="O link e o QR atuais deixam de funcionar, também para quem já entrou com eles. Vais ter de imprimir e afixar o QR novo."
                  confirmLabel="Gerar novo link"
                  onConfirm={() => act(() => rotateInventoryGuestKey(), "Link novo gerado")}
                  trigger={<Button type="button" size="sm" variant="outline" disabled={pending}><RefreshCw /> Gerar novo link</Button>}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Quem tiver o link consegue ver o inventário: não o publiques fora da equipa.
              </p>
              {guest.preview && (
                <p className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                  Isto é o preview: este QR abre o site de testes. Para afixar na sala, descarrega-o no site final.
                </p>
              )}
            </div>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">Desligado: o link e o QR não funcionam. Liga o interruptor para gerar o link.</p>
        )}
      </Card>

      {invites.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">Convidados (convite pendente) · {invites.length}</h3>
          {invites.map((i) => (
            <Card key={i.id} className="flex flex-row flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 truncate text-sm font-medium">{i.email} <Badge variant="secondary">Convidado</Badge></div>
                <div className="text-xs text-muted-foreground">Expira a {new Date(i.expiresAt).toLocaleDateString("pt-PT", { timeZone: "Europe/Lisbon" })}</div>
              </div>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => act(() => resendInventoryInvite({ id: i.id }), "Convite reenviado")}>
                <RefreshCw /> Reenviar
              </Button>
              <Button size="icon-sm" variant="ghost" aria-label="Cancelar convite" disabled={pending} onClick={() => act(() => revokeInventoryInvite({ id: i.id }), "Convite cancelado")}>
                <X />
              </Button>
            </Card>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-medium text-muted-foreground">
          Quem tem acesso ({users.length}) · {users.filter((u) => u.siteUser).length} da equipa (user do site) · {users.filter((u) => u.role === "inventory").length} de fora · {users.filter((u) => u.role === "google").length} com Google
        </h3>
        {users.length === 0 && <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Ainda ninguém tem acesso.</p>}
        {[...users].sort((x, y) => Number(y.siteUser) - Number(x.siteUser) || x.name.localeCompare(y.name)).map((u) => (
          <Card key={u.id} className="flex flex-row flex-wrap items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{u.name}</div>
              <div className="truncate text-xs text-muted-foreground">{u.email}</div>
            </div>
            {u.siteUser ? (
              <Badge>User do site · {ROLE_LABELS[u.role].label}</Badge>
            ) : (
              <Badge variant="outline">{u.role === "google" ? "Google · não remove" : "De fora · só inventário"}</Badge>
            )}
            {!u.verified && <Badge variant="secondary">Email por confirmar</Badge>}
            {!u.siteUser && (
              <ConfirmDialog
                destructive
                title={`Remover acesso de ${u.name}?`}
                description={`A conta é apagada e a sessão termina. O histórico do inventário mantém o nome e o email.${u.role === "google" ? " Pode voltar a entrar com o Google." : ""}`}
                confirmLabel="Remover"
                onConfirm={() => act(() => removeInventoryUser({ userId: u.id }), "Acesso removido")}
                trigger={<Button size="icon-sm" variant="ghost" aria-label="Remover acesso"><Trash2 /></Button>}
              />
            )}
          </Card>
        ))}
      </div>
    </section>
  );
}
