"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MailCheck, RotateCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { resendEmail, sendQueuedEmails } from "../../_actions/emails";
import { EmptyState } from "../../_components/page-header";
import { dateTimeFmt } from "../../_lib/labels";

export type EmailRow = {
  id: string;
  to: string;
  subject: string;
  template: string;
  status: "sent" | "failed" | "scheduled";
  /** Só para agendados: quando deve sair (previsão) */
  plannedFor?: string;
  error: string | null;
  createdAt: string;
  resendable: boolean;
};

export function EmailsView({ rows, status, q, canResend, scheduledCount }: { rows: EmailRow[]; status: string; q: string; canResend: boolean; scheduledCount: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [search, setSearch] = useState(q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const push = (next: { status?: string; q?: string }) => {
    const p = new URLSearchParams();
    const s = next.status ?? status;
    const query = next.q ?? search;
    if (s) p.set("status", s);
    if (query) p.set("q", query);
    router.replace(`/admin/emails${p.size ? `?${p}` : ""}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={status || "all"} onValueChange={(v) => push({ status: v === "all" ? "" : v })}>
          <TabsList>
            <TabsTrigger value="all">Todos</TabsTrigger>
            <TabsTrigger value="scheduled">Agendados{scheduledCount > 0 ? ` (${scheduledCount})` : ""}</TabsTrigger>
            <TabsTrigger value="failed">Falhados</TabsTrigger>
            <TabsTrigger value="sent">Enviados</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Destinatário ou assunto…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              clearTimeout(timer.current);
              const v = e.target.value;
              timer.current = setTimeout(() => push({ q: v }), 350);
            }}
          />
        </div>
      </div>

      {status === "scheduled" && scheduledCount > 0 && canResend && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/40 p-3 text-sm">
          <p className="min-w-0 flex-1 text-muted-foreground">
            Estes emails esperam por quota (limite diário do Resend). Saem sozinhos assim que houver; podes tentar já.
          </p>
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await sendQueuedEmails().catch(() => ({ ok: false as const, error: "Erro de ligação. Tenta novamente." }));
                if (!r.ok) return void toast.error(r.error);
                if (r.sent > 0) toast.success(`Enviados: ${r.sent}${r.remaining ? ` · ainda em fila: ${r.remaining}` : ""}`);
                else toast.info("Ainda não há quota livre: continuam em fila.");
                router.refresh();
              })
            }
          >
            <RotateCw /> Enviar agora
          </Button>
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState icon={MailCheck} title={status === "scheduled" ? "Sem emails agendados" : "Sem emails"} />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Destinatário</TableHead>
                <TableHead>Assunto</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="hidden md:table-cell">Data</TableHead>
                {canResend && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="max-w-48 truncate">{e.to}</TableCell>
                  <TableCell className="max-w-md">
                    <span className="line-clamp-2">{e.subject}</span>
                    <span className="font-mono text-xs text-muted-foreground">{e.template}</span>
                    {e.error && <p className="mt-1 text-xs text-destructive">{e.error}</p>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={e.status === "failed" ? "destructive" : e.status === "scheduled" ? "outline" : "secondary"}>{e.status === "failed" ? "Falhou" : e.status === "scheduled" ? "Agendado" : "Enviado"}</Badge>
                  </TableCell>
                  <TableCell className="hidden whitespace-nowrap text-muted-foreground md:table-cell">{e.status === "scheduled" ? `Sai ${e.plannedFor ?? "em breve"}` : dateTimeFmt(e.createdAt)}</TableCell>
                  {canResend && (
                    <TableCell>
                      {e.resendable ? (
                        <Button
                          size="xs"
                          variant="outline"
                          disabled={pending}
                          onClick={() =>
                            start(async () => {
                              const r = await resendEmail({ logId: e.id }).catch(() => ({ ok: false as const, error: "Erro de ligação. Tenta novamente." }));
                              if (r.ok) {
                                toast.success("Email reenviado");
                                router.refresh();
                              } else toast.error(r.error);
                            })
                          }
                        >
                          <RotateCw /> Reenviar
                        </Button>
                      ) : e.status === "failed" ? (
                        <span className="text-xs text-muted-foreground">Não reenviável</span>
                      ) : null}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
