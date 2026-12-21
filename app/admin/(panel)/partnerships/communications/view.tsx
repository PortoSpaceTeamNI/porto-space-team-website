"use client";

import { MessagesSquare, Search } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { EmptyState } from "../../../_components/page-header";
import { CHANNELS, CHANNEL_LABEL, DIRECTIONS, DIRECTION_LABEL, type CommRow } from "../constants";
import { Pick, usePartnerships } from "../provider";
import { CommItem } from "../shared";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function CommunicationsView({ items }: { items: CommRow[] }) {
  const { companies, users, companyName, userName } = usePartnerships();
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q);
  const [company, setCompany] = useState<string | null>(null);
  const [channel, setChannel] = useState<string | null>(null);
  const [author, setAuthor] = useState<string | null>(null);
  const [dir, setDir] = useState<string | null>(null);
  const [limit, setLimit] = useState(50);

  const filtered = useMemo(() => {
    const n = norm(dq.trim());
    return items.filter(
      (c) =>
        (!company || c.companyId === company) &&
        (!channel || c.channel === channel) &&
        (!author || c.authorId === author) &&
        (!dir || c.direction === dir) &&
        (!n || norm(`${c.summary} ${c.onBehalfOf ?? ""} ${companyName(c.companyId)} ${userName(c.authorId)}`).includes(n)),
    );
  }, [items, dq, company, channel, author, dir, companyName, userName]);

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Pesquisar…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Pesquisar" />
        </div>
        <Pick value={company} onChange={setCompany} allowNone placeholder="Todas as empresas" options={companies.map((c) => ({ value: c.id, label: c.name }))} />
        <Pick value={channel} onChange={setChannel} allowNone placeholder="Todos os canais" options={CHANNELS.map((v) => ({ value: v, label: CHANNEL_LABEL[v] }))} />
        <Pick value={author} onChange={setAuthor} allowNone placeholder="Todos os autores" options={users.map((u) => ({ value: u.id, label: u.name }))} />
        <Pick value={dir} onChange={setDir} allowNone placeholder="Qualquer sentido" options={DIRECTIONS.map((v) => ({ value: v, label: DIRECTION_LABEL[v] }))} />
      </div>
      <p className="text-xs text-muted-foreground">{filtered.length} registo{filtered.length === 1 ? "" : "s"}</p>
      {filtered.length === 0 ? (
        <EmptyState icon={MessagesSquare} title="Sem comunicações" description="Ajusta os filtros ou regista uma nova comunicação." />
      ) : (
        <>
          <ul className="space-y-2">{filtered.slice(0, limit).map((c) => <CommItem key={c.id} c={c} />)}</ul>
          {filtered.length > limit && (
            <button type="button" onClick={() => setLimit((l) => l + 50)} className="w-full rounded-xl border border-dashed py-2 text-sm text-muted-foreground hover:bg-muted/40">
              Mostrar mais ({filtered.length - limit})
            </button>
          )}
        </>
      )}
    </div>
  );
}
