"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { MAX_CHOICES, type DepartmentOption } from "@/lib/applications-shared";
import { groupDepartments } from "@/lib/department-groups";
import { cn } from "@/lib/utils";

/**
 * Escolha + ordenação de departamentos. Só botões (teclado e toque): sem arrastar.
 * `value` é a lista ordenada de ids (a posição 0 é a 1.ª opção).
 */
export function DepartmentRanker({
  departments,
  value,
  onChange,
  error,
}: {
  departments: DepartmentOption[];
  value: string[];
  onChange: (next: string[]) => void;
  error?: string;
}) {
  const t = useTranslations("apply.departments");
  const byId = new Map(departments.map((d) => [d.id, d]));
  const selected = value.map((id) => byId.get(id)).filter((d): d is DepartmentOption => !!d);
  const available = departments.filter((d) => !value.includes(d.id));
  const full = value.length >= MAX_CHOICES;

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  if (departments.length === 0) {
    return (
      <div className="surface p-8 text-center">
        <p className="font-medium">{t("empty.title")}</p>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{t("empty.body")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="ranking-h">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id="ranking-h" className="text-sm font-medium">
            {t("yourRanking")}
          </h3>
          <span className="font-mono text-xs text-muted-foreground" aria-live="polite">
            {t("counter", { count: value.length, max: MAX_CHOICES })}
          </span>
        </div>

        {selected.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">{t("rankingEmpty")}</p>
        ) : (
          <ol className="mt-3 space-y-2">
            {selected.map((d, i) => (
              <li key={d.id} className="flex min-w-0 items-center gap-3 rounded-2xl border bg-card p-3 pr-2">
                <span
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-sm font-semibold text-primary-foreground"
                  aria-label={t("choice", { n: i + 1 })}
                >
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{d.name}</p>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">{d.code}</p>
                </div>
                <div className="flex shrink-0 items-center">
                  <Button type="button" variant="ghost" size="icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label={t("moveUp", { name: d.name })}>
                    <ArrowUp />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" disabled={i === selected.length - 1} onClick={() => move(i, 1)} aria-label={t("moveDown", { name: d.name })}>
                    <ArrowDown />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" onClick={() => onChange(value.filter((x) => x !== d.id))} aria-label={`${t("remove")} ${d.name}`}>
                    <X />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </section>

      {available.length > 0 && (
        <section aria-labelledby="available-h">
          <h3 id="available-h" className="text-sm font-medium">
            {t("available")}
          </h3>
          {full && <p className="mt-1 text-xs text-muted-foreground">{t("maxReached", { max: MAX_CHOICES })}</p>}
          {groupDepartments(available).map((g) => (
          <div key={g.key} className="mt-4">
          <h4 className="eyebrow">{t(`groups.${g.key}`)}</h4>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {g.items.map((d) => (
              <li key={d.id} className={cn("flex min-w-0 items-start gap-3 rounded-2xl border p-4", full && "opacity-60")}>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{d.description}</p>
                  {(d.details || d.requirements.length > 0) && (
                    <details className="group mt-2 text-xs">
                      <summary className="cursor-pointer font-medium text-primary marker:content-none [&::-webkit-details-marker]:hidden">
                        <span className="group-open:hidden">{t("learnMore")}</span>
                        <span className="hidden group-open:inline">{t("showLess")}</span>
                      </summary>
                      {d.details && <p className="mt-2 whitespace-pre-line text-muted-foreground">{d.details}</p>}
                      {d.requirements.length > 0 && (
                        <div className="mt-2">
                          <p className="font-medium">{t("lookingFor")}</p>
                          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                            {d.requirements.map((r) => <li key={r}>{r}</li>)}
                          </ul>
                        </div>
                      )}
                    </details>
                  )}
                </div>
                <Button type="button" variant="outline" size="sm" disabled={full} onClick={() => onChange([...value, d.id])} aria-label={`${t("add")} ${d.name}`}>
                  <Plus /> <span className="hidden min-[400px]:inline">{t("add")}</span>
                </Button>
              </li>
            ))}
          </ul>
          </div>
          ))}
        </section>
      )}
    </div>
  );
}
