"use client";

import { useMemo, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { copySponsors } from "../../_actions/sponsors";
import { FormDialog } from "../../_components/form-dialog";
import { useAction } from "../../_components/use-action";

type Item = { id: string; name: string; categoryId: string; year: string; logoLight: string };
const norm = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Trazer patrocinadores de outro ano letivo: escolhe-se o ano e depois quais. */
export function CopyDialog({ to, years, sponsors, categories, onClose }: { to: string; years: string[]; sponsors: Item[]; categories: { id: string; name: { pt: string } }[]; onClose: () => void }) {
  const { run, pending } = useAction();
  // por omissão, o ano mais próximo antes deste que tenha patrocinadores
  const sources = years.filter((y) => y !== to && sponsors.some((s) => s.year === y));
  const [from, setFrom] = useState(sources.find((y) => y < to) ?? sources[0] ?? "");
  const have = useMemo(() => new Set(sponsors.filter((s) => s.year === to).map((s) => norm(s.name))), [sponsors, to]);
  const list = useMemo(() => sponsors.filter((s) => s.year === from), [sponsors, from]);
  const free = list.filter((s) => !have.has(norm(s.name)));
  // guarda-se o que foi desmarcado: ao mudar de ano começa tudo escolhido
  const [off, setOff] = useState<Set<string>>(new Set());
  const chosen = free.filter((s) => !off.has(s.id));
  const toggle = (ids: string[], on: boolean) =>
    setOff((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => (on ? next.delete(id) : next.add(id)));
      return next;
    });
  return (
    <FormDialog
      open
      wide
      onClose={onClose}
      pending={pending || chosen.length === 0}
      title={`Copiar patrocinadores para ${to}`}
      submitLabel={`Copiar ${chosen.length}`}
      onSubmit={() => run(() => copySponsors(from, to, chosen.map((s) => s.id)), `Patrocinadores copiados para ${to}`, onClose)}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="copy-from">Copiar de</Label>
          <select id="copy-from" className="h-10 w-48 rounded-md border bg-background px-3 text-sm" value={from} onChange={(e) => (setFrom(e.target.value), setOff(new Set()))}>
            {sources.map((y) => <option key={y} value={y}>{y} ({sponsors.filter((s) => s.year === y).length})</option>)}
          </select>
        </div>
        {free.length > 0 && (
          <button type="button" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => toggle(free.map((s) => s.id), chosen.length < free.length)}>
            {chosen.length < free.length ? "Escolher todos" : "Desmarcar todos"}
          </button>
        )}
      </div>
      <div className="max-h-[50dvh] space-y-4 overflow-y-auto rounded-lg border p-3">
        {categories.map((c) => {
          const inCat = list.filter((s) => s.categoryId === c.id);
          if (!inCat.length) return null;
          const catFree = inCat.filter((s) => !have.has(norm(s.name)));
          const on = catFree.filter((s) => !off.has(s.id)).length;
          return (
            <fieldset key={c.id}>
              <label className="mb-1.5 flex w-fit items-center gap-2 text-sm font-semibold">
                <Checkbox disabled={!catFree.length} checked={on > 0 && on === catFree.length ? true : on > 0 ? "indeterminate" : false} onCheckedChange={(v) => toggle(catFree.map((s) => s.id), v === true)} />
                {c.name.pt} <span className="text-xs font-normal text-muted-foreground">{on}/{inCat.length}</span>
              </label>
              <div className="grid gap-1 pl-6 sm:grid-cols-2">
                {inCat.map((s) => {
                  const dup = have.has(norm(s.name));
                  return (
                    <label key={s.id} className="flex min-w-0 items-center gap-2 text-sm">
                      <Checkbox disabled={dup} checked={!dup && !off.has(s.id)} onCheckedChange={(v) => toggle([s.id], v === true)} />
                      <span className={dup ? "truncate text-muted-foreground" : "truncate"}>{s.name}{dup && ` (já está em ${to})`}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">Ficam cópias independentes: podes editá-las em {to} sem mexer em {from}.</p>
    </FormDialog>
  );
}
