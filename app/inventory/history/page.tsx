import Link from "next/link";
import { History, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listHistory } from "@/lib/inventory/history";
import { ACCOUNT_LABELS, ACTION_LABELS, HISTORY_GROUPS, historyHref, type HistoryAccount, type HistoryAction } from "@/lib/inventory/history-labels";
import { fmtDateTime } from "../_components/format";
import { NativeSelect } from "../_components/native-select";
import { pageGuard } from "../_components/part-b/guard";
import { PageHead } from "../_components/part-b/page-head";
import { EmptyState } from "../_components/states";

export const dynamic = "force-dynamic";
export const metadata = { title: "Histórico · Inventário" };

type SP = { q?: string; conta?: string; tipo?: string; pagina?: string };

const has = <T extends string>(o: Record<T, unknown>, k: string | undefined): k is T => !!k && Object.hasOwn(o, k);

/** Tudo o que se fez no inventário, por quem e com que conta. Só Admin e Superadmin. */
export default async function HistoryPage({ searchParams }: { searchParams: Promise<SP> }) {
  await pageGuard("inventory:history");
  const sp = await searchParams;
  const account = has(ACCOUNT_LABELS, sp.conta) ? sp.conta : undefined;
  const group = HISTORY_GROUPS.find((g) => g.key === sp.tipo)?.key;
  const { rows, hasMore, page } = await listHistory({ q: sp.q, account, group, page: Math.min(Math.trunc(Number(sp.pagina)) || 1, 10_000) });
  const filtered = !!(sp.q?.trim() || account || group);
  const query = { ...(sp.q ? { q: sp.q } : {}), ...(account ? { conta: account } : {}), ...(group ? { tipo: group } : {}) };

  return (
    <>
      <PageHead eyebrow="Inventário" title="Histórico" description="Tudo o que se fez no inventário e quem o fez. Só Admin e Superadmin veem esta página." />
      <form action="/inventory/history" className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]" key={JSON.stringify(query)}>
        <Input name="q" defaultValue={sp.q ?? ""} placeholder="Nome, email ou artigo…" aria-label="Pesquisar no histórico" className="h-11 text-base md:text-sm" />
        <NativeSelect className="md:h-11" name="tipo" aria-label="Tipo de ação" defaultValue={group ?? ""} placeholder="Todas as ações" options={HISTORY_GROUPS.map((g) => ({ value: g.key, label: g.label }))} />
        <NativeSelect className="md:h-11" name="conta" aria-label="Tipo de conta" defaultValue={account ?? ""} placeholder="Todas as contas" options={(Object.keys(ACCOUNT_LABELS) as HistoryAccount[]).map((k) => ({ value: k, label: ACCOUNT_LABELS[k] }))} />
        <Button type="submit" variant="outline" className="h-11">
          <Search /> Filtrar
        </Button>
      </form>

      {rows.length === 0 ? (
        <EmptyState
          icon={<History />}
          title={filtered ? "Nada com estes filtros" : "Ainda não há histórico"}
          description={filtered ? undefined : "Cada ação no inventário fica registada aqui."}
          action={
            filtered || page > 1 ? (
              <Button asChild variant="outline" className="h-11">
                <Link href="/inventory/history">Ver tudo</Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="surface divide-y overflow-hidden">
          {rows.map((r) => {
            const href = historyHref(r);
            const guest = r.account === "guest";
            return (
              <li key={r.id} className="grid gap-x-4 gap-y-1.5 px-4 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
                <div className="min-w-0 space-y-0.5">
                  <p className="break-words">
                    <span className="font-medium">{has(ACTION_LABELS, r.action) ? ACTION_LABELS[r.action as HistoryAction] : r.action}</span>
                    {r.label && (
                      <>
                        {" · "}
                        {href ? (
                          <Link href={href} className="hover:underline">
                            {r.label}
                          </Link>
                        ) : (
                          r.label
                        )}
                      </>
                    )}
                  </p>
                  {r.details && <p className="break-words text-xs text-muted-foreground">{r.details}</p>}
                  <time dateTime={r.at.toISOString()} className="block text-xs text-muted-foreground">
                    {fmtDateTime(r.at)}
                  </time>
                </div>
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 sm:flex-col sm:items-end sm:text-right">
                  <span className="max-w-full truncate font-medium">{r.userName || "Pessoa desconhecida"}</span>
                  {!guest && r.userEmail && <span className="max-w-full truncate text-xs text-muted-foreground">{r.userEmail}</span>}
                  <Badge variant={r.account === "site" ? "default" : r.account === "google" ? "secondary" : "outline"}>
                    {has(ACCOUNT_LABELS, r.account) ? ACCOUNT_LABELS[r.account] : r.account}
                  </Badge>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {(page > 1 || hasMore) && (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-2">
          {page > 1 ? (
            <Button asChild variant="outline" className="h-11">
              <Link href={{ pathname: "/inventory/history", query: { ...query, pagina: page - 1 } }}>Mais recentes</Link>
            </Button>
          ) : (
            <span />
          )}
          <span className="text-xs text-muted-foreground">Página {page}</span>
          {hasMore ? (
            <Button asChild variant="outline" className="h-11">
              <Link href={{ pathname: "/inventory/history", query: { ...query, pagina: page + 1 } }}>Mais antigas</Link>
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
