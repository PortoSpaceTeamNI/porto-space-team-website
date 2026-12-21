"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { setMyDepartments } from "../../_actions/profile";
import { useRun } from "./use-run";

export type DeptGroup = { title: string; departments: { id: string; name: string }[] };

/** Departamentos a que a pessoa pertence (decide o que pode editar). */
export function ProfileForm({ groups, initial }: { groups: DeptGroup[]; initial: string[] }) {
  const [sel, setSel] = useState<Set<string>>(() => new Set(initial));
  const [saved, setSaved] = useState(() => [...initial].sort().join());
  const { pending, run } = useRun();
  const dirty = [...sel].sort().join() !== saved;

  const toggle = (id: string, on: boolean) =>
    setSel((cur) => {
      const n = new Set(cur);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  async function save() {
    const r = await run(() => setMyDepartments({ departmentIds: [...sel] }), { success: "Departamentos guardados." });
    if (r.ok) setSaved([...sel].sort().join());
  }

  return (
    <div className="space-y-5">
      {groups.map((g) => (
        <fieldset key={g.title} className="surface overflow-hidden">
          <legend className="sr-only">{g.title}</legend>
          <h2 className="border-b bg-muted/40 px-4 py-2.5 text-sm font-semibold">{g.title}</h2>
          <ul className="divide-y">
            {g.departments.map((d) => (
              <li key={d.id}>
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-muted/60">
                  <Checkbox checked={sel.has(d.id)} onCheckedChange={(v) => toggle(d.id, v === true)} className="size-5" />
                  <span className="text-sm">{d.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      ))}
      <Button type="button" className="h-11" onClick={save} disabled={pending || !dirty}>
        {pending ? "A guardar…" : "Guardar"}
      </Button>
    </div>
  );
}
