"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, KeyRound, Loader2, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { createPrinterKey, removePrinterKey } from "../../_actions/inventory-printer";
import { ConfirmDialog } from "../../_components/confirm-dialog";

const fmt = (iso: string) => new Date(iso).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" });

export type LabelPrinterInfo = {
  url: string;
  docs: string;
  key: { prefix: string; createdAt: string } | null;
  state: { seenAt: string; model: string; tapeMm: number; error: string } | null;
};

/** Ligação ao PC da sala que tem a máquina de etiquetas (tools/print-agent). */
export function LabelPrinter({ info }: { info: LabelPrinterInfo }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [fresh, setFresh] = useState<string | null>(null);
  const env = fresh ? `PST_URL=${info.url}\nPST_PRINT_KEY=${fresh}` : "";

  function create() {
    start(async () => {
      const r = await createPrinterKey().catch(() => ({ ok: false as const, error: "Erro de ligação. Tenta novamente." }));
      if (!r.ok) return void toast.error(r.error);
      setFresh(r.key);
      router.refresh();
    });
  }
  function remove() {
    start(async () => {
      const r = await removePrinterKey().catch(() => ({ ok: false as const, error: "Erro de ligação. Tenta novamente." }));
      if (!r.ok) return void toast.error(r.error);
      setFresh(null);
      toast.success("Impressora desligada do site");
      router.refresh();
    });
  }

  return (
    <Card className="mt-4 space-y-4 p-4">
      <div>
        <h3 className="flex items-center gap-2 font-medium"><Printer className="size-4 text-primary" /> Impressora de etiquetas</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Permite imprimir na máquina da sala a partir de qualquer telemóvel ou computador. O PC onde a máquina está ligada corre um pequeno programa que vai buscar as etiquetas ao site.{" "}
          <a href={info.docs} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Como instalar</a>
        </p>
      </div>
      {info.key && (
        <div className="text-sm">
          <p>
            {info.state ? (
              <>
                Última comunicação da máquina: {fmt(info.state.seenAt)}
                {info.state.model && ` · ${info.state.model}`}
                {info.state.tapeMm > 0 && ` · fita de ${info.state.tapeMm} mm`}
              </>
            ) : (
              "O PC da sala ainda não se ligou."
            )}
          </p>
          {info.state?.error && <p className="text-destructive">{info.state.error}</p>}
          <p className="text-xs text-muted-foreground">
            Chave <code className="rounded bg-muted px-1">{info.key.prefix}…</code> criada a {fmt(info.key.createdAt)}
          </p>
        </div>
      )}
      {fresh && (
        <div className="space-y-2 rounded-xl border bg-muted/40 p-3">
          <p className="text-sm font-medium">Copia já: a chave não volta a aparecer. Cola isto no ficheiro .env do PC da sala.</p>
          <pre className="overflow-x-auto rounded-lg bg-background p-3 text-xs">{env}</pre>
          <Button type="button" size="sm" variant="outline" onClick={() => void navigator.clipboard.writeText(env).then(() => toast.success("Copiado"))}>
            <Copy /> Copiar
          </Button>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {info.key ? (
          <>
            <ConfirmDialog
              trigger={<Button type="button" size="sm" variant="outline" disabled={pending}><KeyRound /> Gerar chave nova</Button>}
              title="Gerar uma chave nova?"
              description="A chave atual deixa de funcionar: o PC da sala só volta a imprimir quando lá puseres a nova."
              confirmLabel="Gerar"
              onConfirm={create}
            />
            <ConfirmDialog
              trigger={<Button type="button" size="sm" variant="ghost" disabled={pending}><Trash2 /> Desligar</Button>}
              title="Desligar a impressora do site?"
              description="O PC da sala deixa de receber etiquetas. Continua a dar para imprimir pelo navegador."
              confirmLabel="Desligar"
              destructive
              onConfirm={remove}
            />
          </>
        ) : (
          <Button type="button" size="sm" disabled={pending} onClick={create}>
            {pending ? <Loader2 className="animate-spin" /> : <KeyRound />} Criar chave para o PC da sala
          </Button>
        )}
      </div>
    </Card>
  );
}
