"use client";

import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { deleteProject, moveProject, setProjectVisible } from "../../_actions/projects";
import { ConfirmDialog } from "../../_components/confirm-dialog";
import { MoveButtons } from "../../_components/move-buttons";
import { useAction } from "../../_components/use-action";

type Item = { id: string; slug: string; name: string; tagline: string; coverUrl: string | null; visible: boolean };

export function ProjectsList({ items }: { items: Item[] }) {
  const { run, pending } = useAction();
  if (items.length === 0) return <p className="py-10 text-center text-sm text-muted-foreground">Ainda não há projetos.</p>;
  return (
    <div className="grid gap-3">
      {items.map((p, i) => (
        <Card key={p.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
          <MoveButtons first={i === 0} last={i === items.length - 1} disabled={pending} onMove={(d) => run(() => moveProject(p.id, d))} />
          <div className="h-14 w-24 shrink-0 overflow-hidden rounded-md bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.coverUrl && <img src={p.coverUrl} alt="" className="size-full object-cover" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 font-medium">{p.name} {!p.visible && <Badge variant="secondary">Escondido</Badge>}</p>
            <p className="line-clamp-1 text-sm text-muted-foreground">{p.tagline}</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={p.visible} disabled={pending} onCheckedChange={(v) => run(() => setProjectVisible(p.id, v))} /> Visível
          </label>
          <div className="flex">
            <Button asChild variant="ghost" size="icon-sm" aria-label="Editar">
              <Link href={`/admin/projects/${p.slug}`}><Pencil /></Link>
            </Button>
            <ConfirmDialog
              destructive
              title={`Apagar "${p.name}"?`}
              description="Esta ação é permanente."
              confirmLabel="Apagar"
              onConfirm={() => run(() => deleteProject(p.id), "Projeto apagado")}
              trigger={<Button variant="ghost" size="icon-sm" aria-label="Apagar"><Trash2 /></Button>}
            />
          </div>
        </Card>
      ))}
    </div>
  );
}
