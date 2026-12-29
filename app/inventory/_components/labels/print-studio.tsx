"use client";

import { Download, Loader2, Minus, Plus, Printer, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { itemUnits, type SlimAsset, type SlimStock } from "../../_actions/browse";
import { printInRoom, renderCustomLabel, renderLabel, type PrinterStatus } from "../../_actions/labels";
import { scanCode } from "../../_actions/search";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CodeKind } from "@/lib/inventory/codes";
import { downloadText, qtyText } from "../part-b/format";
import { ItemSearch } from "../part-b/item-search";
import { locationOptions } from "../part-b/location-options";
import { Picker } from "../part-b/picker";
import { useRun } from "../part-b/use-run";
import { RoomPrinter } from "./room-printer";

type Tape = 12 | 24;
type Spec = { t: "code"; kind: CodeKind; id: number; caption: string } | { t: "custom"; title: string; caption: string; qrText: string };
type Entry = { key: string; name: string; spec: Spec; copies: number; svg: string; w: number; h: number };
type Layout = "tape" | "sheet";

async function render(spec: Spec, tape: Tape): Promise<{ svg: string; w: number; h: number } | null> {
  const r = spec.t === "code" ? await renderLabel({ kind: spec.kind, id: spec.id, caption: spec.caption, tape }) : await renderCustomLabel({ title: spec.title, caption: spec.caption, qrText: spec.qrText || undefined, tape });
  if (!r.ok) {
    toast.error(r.error);
    return null;
  }
  return { svg: r.svg, w: r.widthMm, h: r.heightMm };
}
const specKey = (s: Spec) => (s.t === "code" ? `${s.kind}${s.id}` : `x:${s.title}|${s.caption}|${s.qrText}`);
const specName = (s: Spec) => (s.t === "code" ? `${s.kind}${s.id}${s.caption ? ` · ${s.caption}` : ""}` : `${s.title}${s.caption ? ` · ${s.caption}` : ""}`);

/** Escolher o que imprimir e mandar para a máquina da sala, ou imprimir pelo navegador (@page em mm). `room` null = sala não configurada. */
export function PrintStudio({ locations, initial, room, canWrite }: { locations: { id: number; parentId: number | null; name: string }[]; initial: { kind: CodeKind; id: number; caption: string }[]; room: PrinterStatus | null; canWrite: boolean }) {
  const [sent, setSent] = useState(0);
  const { run, pending } = useRun();
  const [tape, setTape] = useState<Tape>(12);
  const [layout, setLayout] = useState<Layout>("tape");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [unitsOf, setUnitsOf] = useState<{ name: string; stock: SlimStock[]; assets: SlimAsset[] } | null>(null);
  const [code, setCode] = useState("");
  const [capText, setCapText] = useState("");
  const [custom, setCustom] = useState({ title: "", caption: "", qrText: "" });
  const tapeRef = useRef(tape);
  const initDone = useRef(false);

  async function add(spec: Spec) {
    const r = await render(spec, tape);
    if (!r) return;
    const key = specKey(spec);
    setEntries((cur) => (cur.some((e) => e.key === key) ? cur.map((e) => (e.key === key ? { ...e, copies: Math.min(e.copies + 1, 50) } : e)) : [...cur, { key, name: specName(spec), spec, copies: 1, ...r }]));
  }

  useEffect(() => {
    if (initDone.current) return;
    initDone.current = true;
    (async () => {
      const out: Entry[] = [];
      for (const i of initial) {
        const spec: Spec = { t: "code", ...i };
        const r = await render(spec, tapeRef.current);
        if (r) out.push({ key: specKey(spec), name: specName(spec), spec, copies: 1, ...r });
      }
      if (out.length) setEntries((cur) => [...cur, ...out.filter((o) => !cur.some((c) => c.key === o.key))]);
    })();
  }, [initial]);

  async function changeTape(t: Tape) {
    setTape(t);
    tapeRef.current = t;
    setBusy(true);
    const next = await Promise.all(entries.map(async (e) => ({ e, r: await render(e.spec, t) })));
    setEntries(next.filter((x) => x.r).map(({ e, r }) => ({ ...e, ...r! })));
    setBusy(false);
  }

  async function addByCode() {
    const c = code.trim();
    if (!c) return;
    const r = await scanCode({ code: c });
    if (!r.ok) return void toast.error(r.error);
    if (!r.target) return void toast.error(`Código não reconhecido: ${c.slice(0, 30)}`);
    await add({ t: "code", kind: r.target.kind, id: r.target.id, caption: capText.trim() });
    setCode("");
    setCapText("");
  }

  async function openUnits(itemId: number, name: string) {
    const r = await itemUnits({ itemId });
    if (!r.ok) return void toast.error(r.error);
    setUnitsOf({ name, stock: r.stock, assets: r.assets });
  }

  async function sendToRoom() {
    const r = await run(() =>
      printInRoom({
        labels: entries.map(({ spec, copies }) => (spec.t === "code" ? { code: `${spec.kind}${spec.id}`, caption: spec.caption, copies } : { title: spec.title, caption: spec.caption, qrText: spec.qrText, copies })),
      }),
    );
    if (!r.ok) return;
    toast.success(r.count === 1 ? "Etiqueta enviada para a máquina da sala." : `${r.count} etiquetas enviadas para a máquina da sala.`);
    setEntries([]);
    setSent((n) => n + 1);
  }

  const inRoom = !!room && canWrite;
  const pages = entries.flatMap((e) => Array.from({ length: e.copies }, (_, i) => ({ ...e, n: i })));
  const sizes = [...new Set(entries.map((e) => `${e.w}x${e.h}`))];
  const pageCss =
    layout === "tape"
      ? sizes.map((s, i) => `@page lab${i} { size: ${s.split("x")[0]}mm ${s.split("x")[1]}mm; margin: 0; }`).join("\n")
      : `@page { size: A4; margin: 10mm; }`;

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="surface space-y-4 p-4" aria-label="Escolher etiquetas">
          <h2 className="text-sm font-semibold">1. Escolher</h2>
          <Tabs defaultValue="items">
            <TabsList className="h-auto! w-full flex-wrap">
              <TabsTrigger value="items" className="min-h-11 flex-1">Artigos</TabsTrigger>
              <TabsTrigger value="locations" className="min-h-11 flex-1">Sítios</TabsTrigger>
              <TabsTrigger value="units" className="min-h-11 flex-1">Lotes/unidades</TabsTrigger>
              <TabsTrigger value="code" className="min-h-11 flex-1">Código</TabsTrigger>
              <TabsTrigger value="text" className="min-h-11 flex-1">Texto</TabsTrigger>
            </TabsList>
            <TabsContent value="items" className="space-y-2 pt-3">
              <ItemSearch onPick={(it) => add({ t: "code", kind: "I", id: it.id, caption: it.labelText || it.name })} />
              <p className="text-xs text-muted-foreground">Toca num artigo para o juntar às etiquetas.</p>
            </TabsContent>
            <TabsContent value="locations" className="space-y-2 pt-3">
              <Picker title="Adicionar sítio" options={locationOptions(locations)} value={null} onChange={(v) => { const l = locations.find((x) => String(x.id) === v); if (l) void add({ t: "code", kind: "L", id: l.id, caption: l.name }); }} placeholder="Escolher sítio…" />
            </TabsContent>
            <TabsContent value="units" className="space-y-3 pt-3">
              {!unitsOf ? (
                <>
                  <ItemSearch onPick={(it) => openUnits(it.id, it.name)} placeholder="Artigo cujos lotes/unidades queres etiquetar…" />
                </>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium">{unitsOf.name}</p>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setUnitsOf(null)}>Outro artigo</Button>
                  </div>
                  {unitsOf.stock.length + unitsOf.assets.length === 0 && <p className="text-sm text-muted-foreground">Sem lotes nem unidades.</p>}
                  <ul className="space-y-1">
                    {unitsOf.stock.map((s) => (
                      <li key={`s${s.id}`}>
                        <Button type="button" variant="outline" className="h-auto min-h-11 w-full justify-between py-2" onClick={() => add({ t: "code", kind: "S", id: s.id, caption: s.itemName })}>
                          <span className="font-mono">S{s.id}</span>
                          <span className="truncate text-xs font-normal text-muted-foreground">{s.locationPath} · {qtyText(s.quantity, s.countState, s.unit)}</span>
                        </Button>
                      </li>
                    ))}
                    {unitsOf.assets.map((a) => (
                      <li key={`a${a.id}`}>
                        <Button type="button" variant="outline" className="h-auto min-h-11 w-full justify-between py-2" onClick={() => add({ t: "code", kind: "A", id: a.id, caption: a.itemName })}>
                          <span className="font-mono">A{a.id}</span>
                          <span className="truncate text-xs font-normal text-muted-foreground">{a.serial || "sem n.º série"}</span>
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </TabsContent>
            <TabsContent value="code" className="space-y-2 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-code">Código (I5, L12, S40, A7)</Label>
                <Input id="p-code" value={code} onChange={(e) => setCode(e.target.value)} className="h-11 font-mono text-base uppercase md:text-sm" autoCapitalize="characters" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-cap">Texto pequeno (opcional)</Label>
                <Input id="p-cap" value={capText} onChange={(e) => setCapText(e.target.value)} maxLength={80} className="h-11 text-base md:text-sm" />
              </div>
              <Button type="button" className="h-11" onClick={addByCode} disabled={!code.trim()}>
                <Plus /> Juntar
              </Button>
            </TabsContent>
            <TabsContent value="text" className="space-y-2 pt-3">
              <div className="space-y-1.5">
                <Label htmlFor="p-title">Texto grande</Label>
                <Input id="p-title" value={custom.title} maxLength={60} onChange={(e) => setCustom({ ...custom, title: e.target.value })} className="h-11 text-base md:text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-ccap">Texto pequeno (opcional)</Label>
                <Input id="p-ccap" value={custom.caption} maxLength={80} onChange={(e) => setCustom({ ...custom, caption: e.target.value })} className="h-11 text-base md:text-sm" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-qr">QR com este texto/endereço (opcional)</Label>
                <Input id="p-qr" value={custom.qrText} maxLength={500} onChange={(e) => setCustom({ ...custom, qrText: e.target.value })} className="h-11 text-base md:text-sm" />
              </div>
              <Button type="button" className="h-11" onClick={async () => { await add({ t: "custom", ...custom }); setCustom({ title: "", caption: "", qrText: "" }); }} disabled={!custom.title.trim() && !custom.qrText.trim()}>
                <Plus /> Juntar
              </Button>
            </TabsContent>
          </Tabs>
        </section>

        <section className="surface space-y-4 p-4" aria-label="Opções de impressão">
          <h2 className="text-sm font-semibold">{inRoom ? "2. Formato (só para imprimir neste computador)" : "2. Formato"}</h2>
          <div className="space-y-1.5">
            <Label>Fita</Label>
            <div className="flex gap-2" role="radiogroup" aria-label="Largura da fita">
              {([12, 24] as const).map((t) => (
                <Button key={t} type="button" role="radio" aria-checked={tape === t} variant={tape === t ? "default" : "outline"} className="h-11 flex-1" disabled={busy} onClick={() => changeTape(t)}>
                  {t} mm
                </Button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Papel</Label>
            <div className="flex gap-2" role="radiogroup" aria-label="Tipo de papel">
              <Button type="button" role="radio" aria-checked={layout === "tape"} variant={layout === "tape" ? "default" : "outline"} className="h-11 flex-1" onClick={() => setLayout("tape")}>
                Fita (1 por página)
              </Button>
              <Button type="button" role="radio" aria-checked={layout === "sheet"} variant={layout === "sheet" ? "default" : "outline"} className="h-11 flex-1" onClick={() => setLayout("sheet")}>
                Folha A4
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {layout === "tape" ? "Cada etiqueta sai numa página do tamanho exato. No diálogo de impressão, desativa margens e «ajustar à página»." : "Etiquetas lado a lado numa folha A4 normal, com contorno para recortar."}
            </p>
          </div>
        </section>
      </div>

      <section className="space-y-3" aria-label="Etiquetas">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">3. Etiquetas ({pages.length})</h2>
          <div className="flex flex-wrap gap-2">
            {entries.length > 0 && (
              <Button type="button" variant="ghost" className="h-11" onClick={() => setEntries([])}>
                <Trash2 /> Limpar
              </Button>
            )}
            <Button type="button" variant={inRoom ? "outline" : "default"} className="h-11" disabled={pages.length === 0} onClick={() => window.print()}>
              <Printer /> {inRoom ? "Neste computador" : "Imprimir"}
            </Button>
            {inRoom && (
              <Button type="button" className="h-11" disabled={pages.length === 0 || pending} onClick={sendToRoom}>
                {pending ? <Loader2 className="animate-spin" /> : <Printer />} Imprimir na sala
              </Button>
            )}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          {inRoom
            ? "«Imprimir na sala» usa a fita que estiver na máquina (12 ou 24 mm) e o aspeto pode variar um pouco. «Neste computador» abre a janela de impressão do navegador."
            : "Abre a janela de impressão do navegador: escolhe a impressora de etiquetas ligada a este computador, ou «Guardar como PDF»."}
        </p>
        {entries.length === 0 ? (
          <p className="surface p-6 text-center text-sm text-muted-foreground">Ainda não escolheste nada. Junta artigos, sítios, lotes ou texto livre.</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {entries.map((e) => (
              <li key={e.key} className="surface space-y-2 p-3">
                <div className="overflow-x-auto rounded-lg border bg-white p-2">
                  <div style={{ width: `${e.w * 3}mm`, maxWidth: "none" }} className="[&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: e.svg }} />
                </div>
                <p className="truncate text-xs text-muted-foreground">{e.name} · {e.w}×{e.h} mm</p>
                <div className="flex items-center gap-1">
                  <Button type="button" size="icon" variant="outline" className="size-11" aria-label="Menos cópias" onClick={() => setEntries((c) => c.map((x) => (x.key === e.key ? { ...x, copies: Math.max(1, x.copies - 1) } : x)))}>
                    <Minus />
                  </Button>
                  <span className="min-w-10 text-center text-sm tabular-nums" aria-label="Cópias">{e.copies}×</span>
                  <Button type="button" size="icon" variant="outline" className="size-11" aria-label="Mais cópias" onClick={() => setEntries((c) => c.map((x) => (x.key === e.key ? { ...x, copies: Math.min(50, x.copies + 1) } : x)))}>
                    <Plus />
                  </Button>
                  <span className="flex-1" />
                  <Button type="button" size="icon" variant="ghost" className="size-11" aria-label="Descarregar SVG" onClick={() => downloadText(`etiqueta-${e.key.replace(/[^a-z0-9]+/gi, "_")}.svg`, e.svg, "image/svg+xml")}>
                    <Download />
                  </Button>
                  <Button type="button" size="icon" variant="ghost" className="size-11" aria-label="Remover" onClick={() => setEntries((c) => c.filter((x) => x.key !== e.key))}>
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {room && <RoomPrinter initial={room} canWrite={canWrite} refreshKey={sent} />}

      {/* Só aparece ao imprimir; o resto da página é escondido. */}
      <style>{`
        ${pageCss}
        @media print {
          html, body, :has(> #label-print), :has(#label-print) { margin: 0 !important; padding: 0 !important; background: #fff !important; height: auto !important; overflow: visible !important; position: static !important; display: block !important; max-width: none !important; }
          body *:not(#label-print):not(#label-print *):not(:has(#label-print)) { display: none !important; }
          #label-print { display: ${layout === "sheet" ? "flex" : "block"} !important; }
        }
      `}</style>
      <div id="label-print" className="hidden" style={layout === "sheet" ? { flexWrap: "wrap", gap: "4mm", alignItems: "flex-start" } : undefined} aria-hidden>
        {pages.map((p, i) => {
          const idx = sizes.indexOf(`${p.w}x${p.h}`);
          return (
            <div
              key={`${p.key}-${p.n}`}
              style={
                layout === "tape"
                  ? { page: `lab${idx}`, breakAfter: i === pages.length - 1 ? "auto" : "page", width: `${p.w}mm`, height: `${p.h}mm`, overflow: "hidden" }
                  : { breakInside: "avoid", outline: "0.2mm dashed #999", width: `${p.w}mm`, height: `${p.h}mm` }
              }
              dangerouslySetInnerHTML={{ __html: p.svg }}
            />
          );
        })}
      </div>
    </div>
  );
}
