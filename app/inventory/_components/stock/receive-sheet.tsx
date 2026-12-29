"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, PackagePlus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { receive } from "../../_actions/stock";
import { findItems } from "../../_actions/search";
import type { ItemSummary } from "@/lib/inventory/queries";
import type { InvCountState } from "@/db/schema";
import { ActionSheet, FormRow } from "../action-sheet";
import { KindIcon } from "../badges";
import { useInventory } from "../inventory-context";
import { COUNT_STATE_LABELS } from "../labels";
import { NativeSelect } from "../native-select";
import { LocationSelect, PurposeSelect, decodePurpose } from "../purpose-select";
import { parseQtyText, QuantityInput } from "../quantity-input";
import { useRun } from "../use-run";

type Pick = { id: number; name: string; unit: string; kind: ItemSummary["kind"] };

/**
 * Receber stock. Com `item` fixo (página do artigo) ou com pesquisa de artigo (atalho do início).
 * Se `onDoneGoTo` for dado, vai para essa página no fim.
 */
export function ReceiveSheet({ item, open, onOpenChange, goToItem }: { item?: Pick; open: boolean; onOpenChange: (o: boolean) => void; goToItem?: boolean }) {
  const router = useRouter();
  const { run, pending, dialog } = useRun();
  const [picked, setPicked] = useState<Pick | null>(item ?? null);
  const [location, setLocation] = useState("");
  const [qty, setQty] = useState("1");
  const [state, setState] = useState<InvCountState>("exact");
  const [lot, setLot] = useState("");
  const [expires, setExpires] = useState("");
  const [owner, setOwner] = useState("");
  const [note, setNote] = useState("");
  const n = parseQtyText(qty);
  const target = item ?? picked;
  const invalid = !target || !location || (state !== "uncounted" && (n == null || n <= 0));

  function submit() {
    if (!target) return;
    run(
      () =>
        receive({
          itemId: target.id,
          locationId: Number(location),
          quantity: state === "uncounted" ? 0 : (n ?? 0),
          countState: state,
          lot: lot.trim(),
          expiresOn: expires || null,
          owner: decodePurpose(owner),
          note: note.trim(),
        }),
      {
        success: "Stock recebido.",
        onOk: () => {
          onOpenChange(false);
          if (goToItem) router.push(`/inventory/items/${target.id}`);
        },
      },
    );
  }

  return (
    <>
      <ActionSheet open={open} onOpenChange={onOpenChange} title="Receber stock" description={target ? target.name : "Escolhe o artigo e onde o guardas."} submitLabel="Receber" onSubmit={submit} pending={pending} disabled={invalid}>
        {!item && <ItemPicker picked={picked} onPick={setPicked} />}
        <FormRow label="Onde fica" htmlFor="rcv-loc">
          <LocationSelect id="rcv-loc" value={location} onChange={setLocation} />
        </FormRow>
        <FormRow label="Estado da contagem" htmlFor="rcv-state">
          <NativeSelect id="rcv-state" value={state} onChange={(e) => setState(e.target.value as InvCountState)} options={(Object.keys(COUNT_STATE_LABELS) as InvCountState[]).map((k) => ({ value: k, label: COUNT_STATE_LABELS[k] }))} />
        </FormRow>
        {state !== "uncounted" && (
          <FormRow label={`Quantidade${target ? ` (${target.unit})` : ""}`} htmlFor="rcv-qty" hint="Podes escrever contas, ex.: 9+1.">
            <QuantityInput id="rcv-qty" label="Quantidade" value={qty} onChange={setQty} />
          </FormRow>
        )}
        <div className="grid grid-cols-2 gap-3">
          <FormRow label="Lote (opcional)" htmlFor="rcv-lot">
            <Input id="rcv-lot" value={lot} onChange={(e) => setLot(e.target.value)} className="h-11" maxLength={100} />
          </FormRow>
          <FormRow label="Validade (opcional)" htmlFor="rcv-exp">
            <Input id="rcv-exp" type="date" value={expires} onChange={(e) => setExpires(e.target.value)} className="h-11" />
          </FormRow>
        </div>
        <FormRow label="Dono do stock" htmlFor="rcv-owner" hint="Quem pode contar e abater este lote.">
          <PurposeSelect id="rcv-owner" value={owner} onChange={setOwner} />
        </FormRow>
        <FormRow label="Nota (opcional)" htmlFor="rcv-note">
          <Input id="rcv-note" value={note} onChange={(e) => setNote(e.target.value)} className="h-11" maxLength={300} />
        </FormRow>
      </ActionSheet>
      {dialog}
    </>
  );
}

function ItemPicker({ picked, onPick }: { picked: Pick | null; onPick: (p: Pick | null) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ItemSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  useEffect(() => {
    if (!q.trim()) return;
    const mine = ++seq.current;
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await findItems({ q, limit: 8 });
        if (mine === seq.current && r.ok) setResults(r.items);
      } catch {
        /* sem ligação: mantém a lista anterior */
      } finally {
        if (mine === seq.current) setLoading(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  if (picked)
    return (
      <FormRow label="Artigo">
        <div className="flex items-center justify-between gap-2 rounded-xl border p-3 text-sm">
          <span className="truncate font-medium">{picked.name}</span>
          <Button type="button" variant="ghost" size="sm" className="h-9" onClick={() => onPick(null)}>
            Mudar
          </Button>
        </div>
      </FormRow>
    );
  return (
    <FormRow label="Artigo" htmlFor="rcv-item">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input id="rcv-item" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar artigo…" className="h-11 pl-9" autoComplete="off" />
        {loading && <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />}
      </div>
      {q.trim() && (
        <ul className="mt-2 max-h-48 divide-y overflow-y-auto rounded-xl border">
          {results.length === 0 && !loading && <li className="p-3 text-sm text-muted-foreground">Nada encontrado.</li>}
          {results.map((it) => (
            <li key={it.id}>
              <button type="button" className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm hover:bg-muted" onClick={() => onPick({ id: it.id, name: it.name, unit: it.unit, kind: it.kind })}>
                <KindIcon kind={it.kind} /> <span className="truncate">{it.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </FormRow>
  );
}

/** Botão que abre a folha de receber (para o início e a página do artigo). */
export function ReceiveButton({ item, label = "Receber stock", variant = "default", goToItem }: { item?: Pick; label?: string; variant?: "default" | "outline"; goToItem?: boolean }) {
  const [open, setOpen] = useState(false);
  const { offers, gate } = useInventory();
  if (!offers("inventory:edit")) return null;
  return (
    <>
      <Button type="button" variant={variant} className="h-11 gap-2" onClick={() => gate("inventory:edit", () => setOpen(true))}>
        <PackagePlus /> {label}
      </Button>
      {open && <ReceiveSheet item={item} open={open} onOpenChange={setOpen} goToItem={goToItem} />}
    </>
  );
}
