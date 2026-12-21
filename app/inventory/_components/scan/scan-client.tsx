"use client";

import { Camera, CameraOff, ScanLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { scanCode } from "../../_actions/search";
import { Scanner } from "./scanner";

/** Ler uma etiqueta (câmara) ou escrever/colar o código (I5, L12, S40, A7 ou o URL do QR). */
export function ScanClient() {
  const router = useRouter();
  const [cameraOn, setCameraOn] = useState(true);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");

  async function resolve(raw: string) {
    const code = raw.trim();
    if (!code || busy) return;
    setBusy(true);
    try {
      const r = await scanCode({ code });
      if (!r.ok) toast.error(r.error);
      else if (!r.target) toast.error(`Código não reconhecido: ${code.slice(0, 40)}`);
      else {
        toast.success(`${r.target.code} encontrado`);
        router.push(r.target.path);
        return; // fica ocupado até a página mudar
      }
    } catch {
      toast.error("Não foi possível ler o código. Tenta novamente.");
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      {cameraOn ? <Scanner onCode={resolve} paused={busy} /> : <p className="surface p-4 text-sm text-muted-foreground">Câmara desligada.</p>}
      <Button type="button" variant="outline" className="h-11 w-full" onClick={() => setCameraOn((v) => !v)}>
        {cameraOn ? <CameraOff /> : <Camera />} {cameraOn ? "Desligar câmara" : "Ligar câmara"}
      </Button>
      <form
        className="surface space-y-2 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void resolve(text);
        }}
      >
        <label htmlFor="scan-code" className="text-sm font-medium">
          Ou escreve o código
        </label>
        <div className="flex gap-2">
          <Input id="scan-code" value={text} onChange={(e) => setText(e.target.value)} placeholder="I5, L12, S40, A7…" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} className="h-12 font-mono text-base uppercase" />
          <Button type="submit" className="h-12" disabled={busy || !text.trim()}>
            <ScanLine /> Abrir
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">I = artigo, L = sítio, S = lote de stock, A = unidade. Também aceita o endereço completo do QR.</p>
      </form>
    </div>
  );
}
