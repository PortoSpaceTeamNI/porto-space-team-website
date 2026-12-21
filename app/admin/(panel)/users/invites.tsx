"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MailPlus, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/authz";
import type { Role } from "@/db/schema";
import { inviteUser, resendInvite, revokeInvite } from "../../_actions/users";
import { dateFmt } from "../../_lib/labels";

export type InviteRow = { id: string; email: string; role: Role; expiresAt: string };

const ROLES = ASSIGNABLE_ROLES;

export function Invites({ invites }: { invites: InviteRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("member");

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
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Convites</h2>
          <p className="text-sm text-muted-foreground">O painel é só por convite, para emails @up.pt ou @portospaceteam.pt.</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><MailPlus /> Convidar</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Convidar para o painel</DialogTitle>
              <DialogDescription>A pessoa recebe um email com o link para criar a conta. O convite expira em 7 dias.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="inv-email">Email</Label>
                <Input id="inv-email" type="email" placeholder="nome@up.pt" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Perfil</Label>
                <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r} value={r}>{ROLE_LABELS[r].label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{ROLE_LABELS[role].description}</p>
              </div>
            </div>
            <DialogFooter>
              <Button disabled={pending || !email} onClick={() => act(() => inviteUser({ email, role }), "Convite enviado", () => { setOpen(false); setEmail(""); })}>
                {pending && <Loader2 className="animate-spin" />} Enviar convite
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {invites.length > 0 && (
        <div className="space-y-2">
          {invites.map((i) => (
            <Card key={i.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{i.email}</p>
                <p className="text-xs text-muted-foreground">Expira a {dateFmt(i.expiresAt)}</p>
              </div>
              <Badge variant="secondary">{ROLE_LABELS[i.role].label}</Badge>
              <Button size="sm" variant="outline" disabled={pending} onClick={() => act(() => resendInvite({ id: i.id }), "Convite reenviado")}>
                <RefreshCw /> Reenviar
              </Button>
              <Button size="icon-sm" variant="ghost" aria-label="Revogar convite" disabled={pending} onClick={() => act(() => revokeInvite({ id: i.id }), "Convite revogado")}>
                <X />
              </Button>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
