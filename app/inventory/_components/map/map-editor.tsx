"use client";

import { Copy, Eye, Save, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { InvLocation, InvMapShape } from "@/db/schema";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { parseMapLink } from "@/lib/inventory/codes";
import { pathLabel } from "@/lib/inventory/tree";
import { updateMap } from "../../_actions/maps";
import { locationOptions } from "../part-b/location-options";
import { Picker } from "../part-b/picker";
import { useRun } from "../part-b/use-run";
import { clamp, KIND_COLORS, KIND_LABEL, newShapeId, SWATCHES } from "./geometry";
import { RoomCanvas } from "./room-canvas";

type Kind = InvMapShape["kind"];

/** Campo numérico que só aplica ao sair/Enter (permite escrever à vontade). */
function NumField({ label, value, onCommit, min = 0 }: { label: string; value: number; onCommit: (v: number) => void; min?: number }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input
        key={value}
        type="number"
        inputMode="decimal"
        defaultValue={Math.round(value * 10) / 10}
        min={min}
        className="h-11 text-base md:text-sm"
        onBlur={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) onCommit(Math.max(v, min));
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      />
    </div>
  );
}

/** Editor de planta (inventory:admin): adicionar, mover, redimensionar, cor, nome, tipo e ligação a sítios. */
export function MapEditor({ map, locations }: { map: { id: number; name: string; width: number; height: number; shapes: InvMapShape[]; version: number; locationId: number | null }; locations: Pick<InvLocation, "id" | "parentId" | "name">[] }) {
  const [name, setName] = useState(map.name);
  const [width, setWidth] = useState(map.width);
  const [height, setHeight] = useState(map.height);
  const [shapes, setShapes] = useState<InvMapShape[]>(map.shapes);
  const [version, setVersion] = useState(map.version);
  const [saved, setSaved] = useState(() => JSON.stringify({ n: map.name, w: map.width, h: map.height, s: map.shapes }));
  const [selected, setSelected] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const { pending, run } = useRun();

  const current = JSON.stringify({ n: name, w: width, h: height, s: shapes });
  const dirty = current !== saved;
  const sel = shapes.find((s) => s.id === selected) ?? null;
  const unlinked = shapes.filter((s) => !s.link && s.kind !== "fixture").length;
  const options = useMemo(() => locationOptions(locations), [locations]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const patch = (id: string, p: Partial<InvMapShape>) => setShapes((cur) => cur.map((s) => (s.id === id ? { ...s, ...p } : s)));

  function add(kind: Kind) {
    const w = kind === "fixture" ? 40 : 100;
    const h = kind === "fixture" ? 40 : 60;
    const s: InvMapShape = { id: newShapeId(), label: "", kind, color: KIND_COLORS[kind], x: clamp(Math.round(width / 2 - w / 2), 0, width - w), y: clamp(Math.round(height / 2 - h / 2), 0, height - h), w, h, link: "" };
    setShapes((cur) => [...cur, s]);
    setSelected(s.id);
  }
  function duplicate() {
    if (!sel) return;
    const s: InvMapShape = { ...sel, id: newShapeId(), x: clamp(sel.x + 20, 0, width - sel.w), y: clamp(sel.y + 20, 0, height - sel.h), link: "" };
    setShapes((cur) => [...cur, s]);
    setSelected(s.id);
  }
  function remove() {
    if (!sel) return;
    setShapes((cur) => cur.filter((s) => s.id !== sel.id));
    setSelected(null);
  }

  async function save() {
    setStale(false);
    const r = await run(() => updateMap({ mapId: map.id, name, locationId: map.locationId, width, height, shapes, version }), { success: "Planta guardada." });
    if (r.ok) {
      setVersion(r.version);
      setSaved(current);
    } else if (/alter(ou|aram)/i.test(r.error)) setStale(true);
  }

  const linkText = sel?.link ?? "";
  const parsedLink = linkText ? parseMapLink(linkText) : null;
  const linkedLocationId = parsedLink?.kind === "L" ? String(parsedLink.id) : null;

  return (
    <div className="space-y-4 pb-24">
      {stale && (
        <Alert variant="destructive">
          <AlertTitle>A planta mudou entretanto</AlertTitle>
          <AlertDescription>
            Outra pessoa guardou alterações. Recarrega a página para veres a versão mais recente (as tuas alterações por guardar perdem-se).{" "}
            <button type="button" className="font-medium underline" onClick={() => window.location.reload()}>
              Recarregar
            </button>
          </AlertDescription>
        </Alert>
      )}
      {unlinked > 0 && (
        <Alert>
          <AlertTitle>{unlinked} {unlinked === 1 ? "forma por ligar" : "formas por ligar"}</AlertTitle>
          <AlertDescription>Escolhe uma forma e liga-a a um sítio (ex.: o «Armário azul» ao seu L…). Depois, quem consultar a planta vê o que lá está.</AlertDescription>
        </Alert>
      )}

      <section className="surface space-y-3 p-3" aria-label="Sala">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-1">
            <Label htmlFor="map-name" className="text-xs text-muted-foreground">Nome da planta</Label>
            <Input id="map-name" value={name} onChange={(e) => setName(e.target.value)} className="h-11 text-base md:text-sm" />
          </div>
          <NumField label="Largura da sala (cm)" value={width} min={50} onCommit={setWidth} />
          <NumField label="Profundidade da sala (cm)" value={height} min={50} onCommit={setHeight} />
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="self-center text-sm text-muted-foreground">Adicionar:</span>
          {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
            <Button key={k} type="button" variant="outline" className="h-11" onClick={() => add(k)}>
              <span className="size-3 rounded-sm" style={{ background: KIND_COLORS[k] }} aria-hidden /> {KIND_LABEL[k].split(" (")[0]}
            </Button>
          ))}
        </div>
      </section>

      <RoomCanvas width={width} height={height} shapes={shapes} selectedId={selected} editing label="Editor da planta" onSelect={setSelected} onChange={(id, g) => patch(id, g)} />
      <p className="text-xs text-muted-foreground">Arrasta uma forma para a mover; arrasta o quadrado do canto para a redimensionar (passos de 5 cm). Nos telemóveis, aproxima com a pinça. Com uma forma em foco, as setas movem-na.</p>

      {sel ? (
        <section className="surface space-y-3 p-3" aria-label="Forma selecionada">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Forma selecionada</h2>
            <div className="flex gap-1.5">
              <Button type="button" variant="outline" size="icon" className="size-11" onClick={duplicate} aria-label="Duplicar forma">
                <Copy />
              </Button>
              <Button type="button" variant="destructive" size="icon" className="size-11" onClick={remove} aria-label="Apagar forma">
                <Trash2 />
              </Button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="shape-label" className="text-xs text-muted-foreground">Nome</Label>
              <Input id="shape-label" value={sel.label} maxLength={80} onChange={(e) => patch(sel.id, { label: e.target.value })} className="h-11 text-base md:text-sm" />
            </div>
            <div className="space-y-1">
              <Label htmlFor="shape-kind" className="text-xs text-muted-foreground">Tipo</Label>
              <Select value={sel.kind} onValueChange={(v) => patch(sel.id, { kind: v as Kind })}>
                <SelectTrigger id="shape-kind" className="h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
                    <SelectItem key={k} value={k}>
                      {KIND_LABEL[k]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <NumField label="X (cm)" value={sel.x} onCommit={(v) => patch(sel.id, { x: clamp(v, 0, width - sel.w) })} />
            <NumField label="Y (cm)" value={sel.y} onCommit={(v) => patch(sel.id, { y: clamp(v, 0, height - sel.h) })} />
            <NumField label="Largura (cm)" value={sel.w} min={5} onCommit={(v) => patch(sel.id, { w: clamp(v, 5, width - sel.x) })} />
            <NumField label="Altura (cm)" value={sel.h} min={5} onCommit={(v) => patch(sel.id, { h: clamp(v, 5, height - sel.y) })} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Cor</Label>
            <div className="flex flex-wrap items-center gap-2">
              {SWATCHES.map((c) => (
                <button key={c} type="button" onClick={() => patch(sel.id, { color: c })} aria-label={`Cor ${c}`} aria-pressed={sel.color === c} className="size-11 rounded-xl border-2 aria-pressed:border-primary aria-pressed:ring-2 aria-pressed:ring-primary/40" style={{ background: c }} />
              ))}
              <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(sel.color) ? sel.color : KIND_COLORS[sel.kind]} onChange={(e) => patch(sel.id, { color: e.target.value })} aria-label="Cor personalizada" className="h-11 w-14 cursor-pointer rounded-xl border bg-transparent p-1" />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="shape-link" className="text-xs text-muted-foreground">Ligada ao sítio</Label>
            <Picker
              id="shape-link" title="Ligar a um sítio" options={options} value={linkedLocationId}
              onChange={(v) => patch(sel.id, { link: v ? `L${v}` : "" })} none="Sem ligação" placeholder="Escolher sítio…"
            />
            <div className="space-y-1">
              <Label htmlFor="shape-code" className="text-xs text-muted-foreground">…ou escreve um código (L12, I5, S40, A7, C3)</Label>
              <Input id="shape-code" key={sel.id + sel.link} defaultValue={sel.link} placeholder="L12" className="h-11 font-mono text-base md:text-sm" aria-invalid={!!linkText && !parsedLink}
                onBlur={(e) => patch(sel.id, { link: e.target.value.trim().toUpperCase() })} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
              {linkText && !parsedLink && <p className="text-xs text-destructive">Código inválido.</p>}
              {linkedLocationId && <p className="text-xs text-muted-foreground">{pathLabel(locations, Number(linkedLocationId))}</p>}
            </div>
          </div>
        </section>
      ) : (
        <p className="surface p-4 text-sm text-muted-foreground">Seleciona uma forma na planta ou na lista abaixo para a editar.</p>
      )}

      <section aria-label="Formas">
        <h2 className="mb-2 text-sm font-semibold">Formas ({shapes.length})</h2>
        <ul className="surface divide-y overflow-hidden">
          {shapes.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => setSelected(s.id)} aria-pressed={selected === s.id} className="flex min-h-11 w-full items-center gap-3 px-3 py-1.5 text-left hover:bg-muted/60 aria-pressed:bg-muted">
                <span className="size-4 shrink-0 rounded-sm border" style={{ background: s.color }} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-sm">{s.label || <em className="text-muted-foreground">sem nome</em>}</span>
                {s.link ? <Badge variant="secondary" className="font-mono">{s.link}</Badge> : s.kind !== "fixture" && <Badge variant="outline">por ligar</Badge>}
              </button>
            </li>
          ))}
          {shapes.length === 0 && <li className="p-4 text-sm text-muted-foreground">A planta está vazia. Usa «Adicionar» acima.</li>}
        </ul>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-2">
          <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground" aria-live="polite">
            {dirty ? "Alterações por guardar" : "Tudo guardado"}
          </p>
          <Button asChild variant="outline" className="h-11">
            <Link href={`/inventory/map?m=${map.id}`}>
              <Eye /> Ver
            </Link>
          </Button>
          <Button type="button" className="h-11" onClick={save} disabled={pending || !dirty || !name.trim()}>
            <Save /> {pending ? "A guardar…" : "Guardar"}
          </Button>
        </div>
      </div>
    </div>
  );
}
