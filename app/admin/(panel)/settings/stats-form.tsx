"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveStats } from "../../_actions/settings";
import { useAction } from "../../_components/use-action";

type Stats = { founded: number; members: number; projects: number };
const FIELDS: { key: keyof Stats; label: string }[] = [
  { key: "founded", label: "Ano de fundação" },
  { key: "members", label: "Número de membros" },
  { key: "projects", label: "Número de projetos" },
];

export function StatsForm({ initial }: { initial: Stats }) {
  const [v, setV] = useState(initial);
  const { run, pending } = useAction();
  return (
    <Card className="max-w-xl p-6">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => saveStats(v), "Definições guardadas");
        }}
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {FIELDS.map((f) => (
            <div key={f.key} className="space-y-1.5">
              <Label>{f.label}</Label>
              <Input type="number" value={v[f.key]} onChange={(e) => setV({ ...v, [f.key]: Number(e.target.value) })} />
            </div>
          ))}
        </div>
        <Button type="submit" disabled={pending}>Guardar</Button>
      </form>
    </Card>
  );
}
