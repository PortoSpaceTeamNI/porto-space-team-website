"use client";

import { Camera, Flashlight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

const FORMATS = ["data_matrix", "qr_code", "code_128"] as const;
type Found = { format: string; rawValue: string };

/** Com vários códigos à vista, prefere o 2D (diz o que é a peça) aos de barras simples. */
const pick = (found: Found[]) => (found.find((f) => f.format !== "code_128") ?? found[0])?.rawValue;

let detectorPromise: Promise<{ detect: (src: ImageBitmapSource) => Promise<Found[]> }> | null = null;
/** Carrega o leitor (BarcodeDetector nativo ou o polyfill zxing-wasm, servido pelo próprio site). */
function loadDetector() {
  detectorPromise ??= (async () => {
    const mod = await import("barcode-detector/ponyfill");
    mod.prepareZXingModule({
      overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? "/inventory/zxing_reader.wasm" : prefix + path) },
    });
    return new mod.BarcodeDetector({ formats: [...FORMATS] });
  })();
  return detectorPromise;
}

type Problem = "noCamera" | "denied" | "failed";
const PROBLEM_TEXT: Record<Problem, string> = {
  noCamera: "Este navegador não dá acesso à câmara (precisa de HTTPS). Tira uma fotografia à etiqueta ou escreve o código.",
  denied: "A câmara está bloqueada. Permite o acesso nas definições do navegador, ou tira uma fotografia à etiqueta.",
  failed: "Não foi possível abrir a câmara. Tira uma fotografia à etiqueta ou escreve o código.",
};

/**
 * Câmara em direto que chama `onCode` com cada etiqueta lida. Sem câmara (http,
 * permissão negada) oferece tirar uma fotografia, de onde a etiqueta é lida.
 */
export function Scanner({ onCode, paused }: { onCode: (text: string) => void; paused?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [photo, setPhoto] = useState<"reading" | "notFound" | null>(null);
  const [torch, setTorch] = useState<MediaStreamTrack | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const onCodeRef = useRef(onCode);
  const pausedRef = useRef(paused);
  useEffect(() => {
    onCodeRef.current = onCode;
    pausedRef.current = paused;
  });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    let last = "";
    let lastAt = 0;

    async function tick() {
      if (stopped) return;
      const v = video.current;
      if (v && v.readyState >= 2 && !pausedRef.current) {
        try {
          const detector = await loadDetector();
          const text = pick(await detector.detect(v));
          if (text && (text !== last || Date.now() - lastAt > 2500)) {
            last = text;
            lastAt = Date.now();
            navigator.vibrate?.(40);
            onCodeRef.current(text);
          }
        } catch {
          // fotograma ilegível
        }
      }
      timer = setTimeout(tick, 160);
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) return setProblem("noCamera");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (e) {
        return setProblem(e instanceof DOMException && e.name === "NotAllowedError" ? "denied" : "failed");
      }
      if (stopped || !video.current) {
        for (const t of stream.getTracks()) t.stop();
        return;
      }
      video.current.srcObject = stream;
      await video.current.play().catch(() => {});
      const track = stream.getVideoTracks()[0];
      const caps = track.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
      if (caps?.torch) setTorch(track);
      void loadDetector().catch(() => {});
      tick();
    }
    void start();
    return () => {
      stopped = true;
      clearTimeout(timer);
      for (const t of stream?.getTracks() ?? []) t.stop();
    };
  }, []);

  async function toggleTorch() {
    if (!torch) return;
    const on = !torchOn;
    await torch.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }).catch(() => {});
    setTorchOn(on);
  }

  async function readPhoto(file: File) {
    setPhoto("reading");
    try {
      const detector = await loadDetector();
      const text = pick(await detector.detect(file));
      if (text) {
        setPhoto(null);
        onCodeRef.current(text);
        return;
      }
    } catch {
      // não é uma imagem legível
    }
    setPhoto("notFound");
  }

  if (problem) {
    return (
      <div className="surface space-y-3 p-4">
        <p className="text-sm text-muted-foreground">{PROBLEM_TEXT[problem]}</p>
        <Button asChild className="h-12 w-full cursor-pointer" disabled={photo === "reading"}>
          <label>
            <Camera /> {photo === "reading" ? "A ler…" : "Tirar fotografia à etiqueta"}
            <input
              type="file" accept="image/*" capture="environment" hidden disabled={photo === "reading"}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void readPhoto(f);
              }}
            />
          </label>
        </Button>
        {photo === "notFound" && <p role="alert" className="text-sm text-destructive">Não encontrei nenhum código nessa fotografia. Tenta aproximar mais, com boa luz.</p>}
      </div>
    );
  }
  return (
    <div className="relative overflow-hidden rounded-2xl border bg-black">
      <video ref={video} playsInline muted className="aspect-[4/3] w-full object-cover" aria-label="Câmara" />
      <div className="pointer-events-none absolute inset-[18%] rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,.35)]" aria-hidden />
      <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-xs text-white/90">Aponta a câmara ao QR ou código da etiqueta</p>
      {torch && (
        <Button type="button" size="sm" variant="secondary" className="absolute top-2 right-2 h-11" onClick={toggleTorch} aria-pressed={torchOn}>
          <Flashlight /> {torchOn ? "Apagar luz" : "Luz"}
        </Button>
      )}
    </div>
  );
}
