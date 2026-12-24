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

export type InvGuestLink = { enabled: boolean; url: string; qr: string; people: number };

export function InventoryAccess({ users, invites, guest }: { users: InvAccessUser[]; invites: InvAccessInvite[]; guest: InvGuestLink | null }) {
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
          Quem já tem conta Membro, Admin ou Superadmin entra no inventário com essa mesma conta.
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
            <h3 className="flex items-center gap-2 font-medium"><KeyRound className="size-4 text-primary" /> Link de convidado (sem conta)</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Quem abrir este link (ou ler o QR) entra no inventário sem criar conta: só escolhe o nome numa lista com todos os membros da equipa, que fica registado nos movimentos.
              Pode pesquisar, tirar, devolver, mover e emprestar. Não pode editar, contar nem abater, e não vê o painel.
            </p>
          </div>
          <Switch
            checked={!!guest?.enabled}
            disabled={pending}
            aria-label="Ativar o link de convidado"
            onCheckedChange={(v) => act(() => setInventoryGuestEnabled({ enabled: v }), v ? "Link de convidado ativo" : "Link de convidado desligado")}
          />
        </div>
        {guest?.enabled ? (
          <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-start">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={guest.qr} alt="QR do link de convidado" className="size-36 rounded-xl border bg-white p-2" />
            <div className="min-w-0 space-y-2">
              <Input readOnly value={guest.url} onFocus={(e) => e.currentTarget.select()} aria-label="Link de convidado" />
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(guest.url).then(() => toast.success("Link copiado"))}>
                  <Copy /> Copiar link
                </Button>
                <Button asChild size="sm" variant="outline">
                  <a href={guest.qr} download="inventario-convidado-qr.png"><Download /> Descarregar QR</a>
                </Button>
                <ConfirmDialog
                  destructive
                  title="Gerar um link novo?"
                  description="O link e o QR atuais deixam de funcionar e quem entrou como convidado é desligado (volta a entrar com o link novo). Vais ter de imprimir o QR novo."
                  confirmLabel="Gerar novo link"
                  onConfirm={() => act(() => rotateInventoryGuestKey(), "Link novo gerado")}
                  trigger={<Button type="button" size="sm" variant="outline" disabled={pending}><RefreshCw /> Gerar novo link</Button>}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Quem tiver o link entra: partilha-o só com a equipa (ou imprime o QR na sala). {guest.people > 0 ? `${guest.people} ${guest.people === 1 ? "pessoa já entrou" : "pessoas já entraram"} por aqui.` : "Ainda ninguém entrou por aqui."}
              </p>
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
            <Card key={i.id} className="flex flex-wrap items-center gap-3 p-3">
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
          Quem tem acesso ({users.length}) · {users.filter((u) => u.siteUser).length} da equipa (user do site) · {users.filter((u) => !u.siteUser).length} de fora
        </h3>
        {users.length === 0 && <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Ainda ninguém tem acesso.</p>}
        {[...users].sort((x, y) => Number(y.siteUser) - Number(x.siteUser) || x.name.localeCompare(y.name)).map((u) => (
          <Card key={u.id} className="flex flex-wrap items-center gap-3 p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{u.name}</div>
              <div className="truncate text-xs text-muted-foreground">{u.email}</div>
            </div>
            {u.siteUser ? (
              <Badge>User do site · {ROLE_LABELS[u.role].label}</Badge>
            ) : (
              <Badge variant="outline">De fora · só inventário</Badge>
            )}
            {!u.verified && <Badge variant="secondary">Email por confirmar</Badge>}
            {!u.siteUser && (
              <ConfirmDialog
                destructive
                title={`Remover acesso de ${u.name}?`}
                description="A conta é apagada e a sessão termina. O histórico de movimentos do inventário mantém-se."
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
