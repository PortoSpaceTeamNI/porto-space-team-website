"use client";

import { ListChecks } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import { lisbonToday } from "@/lib/interviews/lisbon-time";
import { EmptyState } from "../../../_components/page-header";
import { dayOf, type TaskRow } from "../constants";
import { usePartnerships } from "../provider";
import { UNASSIGNED, UNASSIGNED_LABEL, peopleOptions } from "../people";
import { SearchPick } from "../search-pick";
import { TaskItem } from "../shared";

export function TasksView({ items, meId }: { items: TaskRow[]; meId: string }) {
  const { people, userName } = usePartnerships();
  // o responsável é uma conta do site ou um nome da equipa: filtra-se sempre pelo nome
  const nameOf = useCallback((t: TaskRow) => (t.assigneeId ? userName(t.assigneeId) : (t.assigneeName?.trim() ?? "")), [userName]);
  // começa nas minhas tarefas, se as houver; senão mostra todas
  const [who, setWho] = useState<string | null>(() => (items.some((t) => t.assigneeId === meId) ? userName(meId) : null));
  const options = useMemo(() => {
    const open = new Map<string, number>();
    for (const t of items) if (nameOf(t)) open.set(nameOf(t), (open.get(nameOf(t)) ?? 0) + (t.doneAt ? 0 : 1));
    const free = items.filter((t) => !nameOf(t) && !t.doneAt).length;
    return [{ value: UNASSIGNED, label: free ? `${UNASSIGNED_LABEL} (${free})` : UNASSIGNED_LABEL }, ...peopleOptions(people, [...open.keys()], (n) => (open.get(n) ? `${n} (${open.get(n)})` : n))];
  }, [items, people, nameOf]);
  const [showDone, setShowDone] = useState(false);
  const today = lisbonToday();

  const groups = useMemo(() => {
    const list = items.filter((t) => !who || (who === UNASSIGNED ? !nameOf(t) : nameOf(t) === who));
    const open = list.filter((t) => !t.doneAt);
    return [
      { key: "late", title: "Atrasadas", tone: "text-destructive", items: open.filter((t) => t.dueAt && dayOf(t.dueAt) < today) },
      { key: "today", title: "Hoje", items: open.filter((t) => t.dueAt && dayOf(t.dueAt) === today) },
      { key: "soon", title: "Próximas", items: open.filter((t) => t.dueAt && dayOf(t.dueAt) > today) },
      { key: "none", title: "Sem data", items: open.filter((t) => !t.dueAt) },
      { key: "done", title: "Concluídas", items: list.filter((t) => t.doneAt).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")).slice(0, 50) },
    ] as { key: string; title: string; tone?: string; items: TaskRow[] }[];
  }, [items, who, today, nameOf]);

  const total = groups.reduce((a, g) => a + (g.key === "done" ? 0 : g.items.length), 0);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-64">
          <SearchPick value={who} onChange={setWho} placeholder="Todos os responsáveis" emptyLabel="Todos os responsáveis" searchPlaceholder="Pesquisar membro…" options={options} />
        </div>
        <span className="text-xs text-muted-foreground">{total} em aberto</span>
      </div>
      {total === 0 && groups[4].items.length === 0 ? (
        <EmptyState icon={ListChecks} title={who && who !== UNASSIGNED ? `${who} não tem tarefas` : "Sem tarefas"} description="Cria uma tarefa para não perder nenhum follow-up." />
      ) : (
        groups.map((g) => {
          if (g.key === "done") {
            if (!g.items.length) return null;
            return (
              <section key={g.key}>
                <button type="button" onClick={() => setShowDone((s) => !s)} className="mb-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
                  {g.title} ({g.items.length}) {showDone ? "▾" : "▸"}
                </button>
                {showDone && <ul className="space-y-2">{g.items.map((t) => <TaskItem key={t.id} t={t} />)}</ul>}
              </section>
            );
          }
          if (!g.items.length) return null;
          return (
            <section key={g.key}>
              <h2 className={`mb-2 text-sm font-semibold ${g.tone ?? ""}`}>{g.title} <span className="font-normal text-muted-foreground">({g.items.length})</span></h2>
              <ul className="space-y-2">{g.items.map((t) => <TaskItem key={t.id} t={t} />)}</ul>
            </section>
          );
        })
      )}
    </div>
  );
}
