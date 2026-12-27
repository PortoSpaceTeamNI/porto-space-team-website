"use client";

import { ListChecks } from "lucide-react";
import { useMemo, useState } from "react";
import { lisbonToday } from "@/lib/interviews/lisbon-time";
import { EmptyState } from "../../../_components/page-header";
import { dayOf, type TaskRow } from "../constants";
import { Pick, usePartnerships } from "../provider";
import { TaskItem } from "../shared";

export function TasksView({ items, meId }: { items: TaskRow[]; meId: string }) {
  const { users } = usePartnerships();
  const names = useMemo(() => Array.from(new Set(items.filter((t) => !t.assigneeId && t.assigneeName).map((t) => t.assigneeName as string))).sort((a, b) => a.localeCompare(b, "pt")), [items]);
  // começa nas minhas tarefas, se as houver; senão mostra todas
  const [who, setWho] = useState<string | null>(() => (items.some((t) => t.assigneeId === meId) ? `u:${meId}` : null));
  const [showDone, setShowDone] = useState(false);
  const today = lisbonToday();

  const groups = useMemo(() => {
    const list = items.filter((t) => !who || (who.startsWith("u:") ? t.assigneeId === who.slice(2) : t.assigneeName === who.slice(2)));
    const open = list.filter((t) => !t.doneAt);
    return [
      { key: "late", title: "Atrasadas", tone: "text-destructive", items: open.filter((t) => t.dueAt && dayOf(t.dueAt) < today) },
      { key: "today", title: "Hoje", items: open.filter((t) => t.dueAt && dayOf(t.dueAt) === today) },
      { key: "soon", title: "Próximas", items: open.filter((t) => t.dueAt && dayOf(t.dueAt) > today) },
      { key: "none", title: "Sem data", items: open.filter((t) => !t.dueAt) },
      { key: "done", title: "Concluídas", items: list.filter((t) => t.doneAt).sort((a, b) => (b.doneAt ?? "").localeCompare(a.doneAt ?? "")).slice(0, 50) },
    ] as { key: string; title: string; tone?: string; items: TaskRow[] }[];
  }, [items, who, today]);

  const total = groups.reduce((a, g) => a + (g.key === "done" ? 0 : g.items.length), 0);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-56">
          <Pick value={who} onChange={setWho} allowNone placeholder="Todos os responsáveis" options={[...users.map((u) => ({ value: `u:${u.id}`, label: u.id === meId ? `${u.name} (eu)` : u.name })), ...names.map((n) => ({ value: `n:${n}`, label: n }))]} />
        </div>
        <span className="text-xs text-muted-foreground">{total} em aberto</span>
      </div>
      {total === 0 && groups[4].items.length === 0 ? (
        <EmptyState icon={ListChecks} title="Sem tarefas" description="Cria uma tarefa para não perder nenhum follow-up." />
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
