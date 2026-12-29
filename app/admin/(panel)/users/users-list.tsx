"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ASSIGNABLE_ROLES, ROLE_LABELS } from "@/lib/authz";
import type { Role } from "@/db/schema";
import { approveUser, changeRole, rejectUser, removeUser } from "../../_actions/users";
import { dateFmt } from "../../_lib/labels";
import { EmptyState } from "../../_components/page-header";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: Role;
  approvalStatus: "PENDING" | "APPROVED" | "REJECTED";
  emailVerified: boolean;
  createdAt: string;
  department: string | null;
};

const ROLES = ASSIGNABLE_ROLES;

function RoleSelect({ value, onChange, disabled }: { value: Role; onChange: (r: Role) => void; disabled?: boolean }) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as Role)} disabled={disabled}>
      <SelectTrigger className="w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ROLES.map((r) => (
          <SelectItem key={r} value={r}>
            <div className="flex flex-col items-start">
              <span>{ROLE_LABELS[r].label}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function UserCard({ u, meId, full }: { u: UserRow; meId: string; full: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [role, setRole] = useState<Role>(u.approvalStatus === "APPROVED" ? u.role : "member");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const self = u.id === meId;

  const exec = (fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string) =>
    start(async () => {
      try {
        const r = await fn();
        if (r.ok) {
          toast.success(okMsg);
          router.refresh();
        } else toast.error(r.error ?? "Erro");
      } catch {
        toast.error("Erro de ligação. Tenta novamente.");
      }
    });

  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{u.name}</span>
            {self && <Badge variant="outline">Tu</Badge>}
            {u.approvalStatus === "PENDING" && <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300">Pendente</Badge>}
            {u.approvalStatus === "REJECTED" && <Badge variant="destructive">Rejeitado</Badge>}
            {!u.emailVerified && <Badge variant="outline">Email por verificar</Badge>}
          </div>
          <p className="truncate text-sm text-muted-foreground">{u.email}</p>
          <p className="text-xs text-muted-foreground">
            {u.department ? `${u.department} · ` : ""}Registo em {dateFmt(u.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!full ? (
            <>
              <Badge variant="secondary">{ROLE_LABELS[u.role].label}</Badge>
              {u.role === "member" && !self && (
                <Button variant="ghost" size="icon-sm" onClick={() => setConfirmRemove(true)} aria-label="Remover utilizador" disabled={pending}>
                  <Trash2 className="text-destructive" />
                </Button>
              )}
            </>
          ) : u.approvalStatus === "APPROVED" ? (
            <>
              <RoleSelect
                value={role}
                disabled={pending || (self && u.role === "owner")}
                onChange={(r) => {
                  const prev = role;
                  setRole(r);
                  start(async () => {
                    const res = await changeRole({ userId: u.id, role: r }).catch(() => null);
                    if (!res) {
                      setRole(prev);
                      toast.error("Erro de ligação. Tenta novamente.");
                    } else if (res.ok) {
                      toast.success("Role atualizado");
                      router.refresh();
                    } else {
                      setRole(prev);
                      toast.error(res.error);
                    }
                  });
                }}
              />
              {!self && (
                <Button variant="ghost" size="icon-sm" onClick={() => setConfirmRemove(true)} aria-label="Remover utilizador" disabled={pending}>
                  <Trash2 className="text-destructive" />
                </Button>
              )}
            </>
          ) : (
            <>
              <RoleSelect value={role} onChange={setRole} disabled={pending} />
              <Button size="sm" disabled={pending || !u.emailVerified} onClick={() => exec(() => approveUser({ userId: u.id, role }), "Utilizador aprovado e notificado")}>
                {pending ? <Loader2 className="animate-spin" /> : <Check />} Aprovar
              </Button>
              {u.approvalStatus === "PENDING" && (
                <Button size="sm" variant="outline" disabled={pending} onClick={() => exec(() => rejectUser({ userId: u.id }), "Pedido rejeitado")}>
                  <X /> Rejeitar
                </Button>
              )}
              {u.approvalStatus === "REJECTED" && (
                <Button variant="ghost" size="icon-sm" onClick={() => setConfirmRemove(true)} aria-label="Remover utilizador">
                  <Trash2 className="text-destructive" />
                </Button>
              )}
            </>
          )}
        </div>
      </div>
      {full && u.approvalStatus === "APPROVED" && (
        <p className="text-xs text-muted-foreground">{ROLE_LABELS[role].description}</p>
      )}

      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {u.name}?</AlertDialogTitle>
            <AlertDialogDescription>A conta é eliminada e todas as sessões terminam. Esta ação é irreversível.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => exec(() => removeUser({ userId: u.id }), "Utilizador removido")}>
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
}

export function UsersList({ users, meId, full }: { users: UserRow[]; meId: string; full: boolean }) {
  const pending = users.filter((u) => u.approvalStatus !== "APPROVED");
  const active = users.filter((u) => u.approvalStatus === "APPROVED");
  return (
    <div className="space-y-8">
      {pending.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-muted-foreground">Pedidos de acesso ({pending.length})</h2>
          {pending.map((u) => (
            <UserCard key={u.id} u={u} meId={meId} full={full} />
          ))}
        </section>
      )}
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">Utilizadores ({active.length})</h2>
        {active.length === 0 ? <EmptyState title="Sem utilizadores" /> : active.map((u) => <UserCard key={u.id} u={u} meId={meId} full={full} />)}
      </section>
    </div>
  );
}
