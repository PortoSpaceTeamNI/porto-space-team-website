"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/admin/partnerships", label: "Início", count: null },
  { href: "/admin/partnerships/communications", label: "Comunicação", count: null },
  { href: "/admin/partnerships/companies", label: "Empresas", count: "companies" },
  { href: "/admin/partnerships/pipeline", label: "Pipeline", count: null },
  { href: "/admin/partnerships/tasks", label: "Tarefas", count: "tasks" },
  { href: "/admin/partnerships/needs", label: "Necessidades", count: "needs" },
  { href: "/admin/partnerships/templates", label: "Modelos de email", count: null },
  { href: "/admin/partnerships/marketing", label: "Marketing", count: null },
] as const;

export function TabsNav({ counts }: { counts: { companies: number; tasks: number; needs: number; overdue: number } }) {
  const path = usePathname();
  return (
    <nav aria-label="Secções de Dashboard" className="-mx-1 mb-6 overflow-x-auto border-b">
      <ul className="flex min-w-max gap-1 px-1">
        {TABS.map((t) => {
          const active = t.href === "/admin/partnerships" ? path === t.href : path.startsWith(t.href);
          const n = t.count ? counts[t.count] : 0;
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors",
                  active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
                {n > 0 && (
                  <span className={cn("rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums", t.count === "tasks" && counts.overdue > 0 ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground")}>
                    {n}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
