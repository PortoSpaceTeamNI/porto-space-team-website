import QRCode from "qrcode";
import type { CodeKind } from "./codes";
import { formatCode } from "./codes";
import { InventoryError } from "./errors";

/**
 * Etiquetas como SVG (função pura), para ver no ecrã e imprimir pelo navegador.
 * As da máquina da sala são desenhadas pelo programa do PC (`tools/print-agent`), à
 * resolução dela; aqui a pré-visualização é aproximada. Só QR (biblioteca `qrcode`).
 *
 * Unidades do SVG: milímetros (viewBox = mm, `width`/`height` em mm), para
 * imprimir à escala em fita de 12 ou 24 mm.
 */

export type LabelTape = 12 | 24;

/** Altura imprimível de cada fita (mm) e tamanho do texto. */
const TAPES: Record<LabelTape, { band: number; code: number; caption: number; quiet: number }> = {
  12: { band: 9.5, code: 3.4, caption: 2.4, quiet: 0.6 },
  24: { band: 18, code: 6.4, caption: 4.4, quiet: 1.2 },
};

export type LabelInput = {
  /** O que o QR codifica (normalmente o URL completo do código). */
  qrText: string;
  /** Texto grande (normalmente o código: "A107"). */
  title: string;
  /** Texto pequeno por baixo (nome do artigo/sítio). */
  caption?: string;
  tape?: LabelTape;
  /** false = só texto, sem QR (etiqueta personalizada). */
  qr?: boolean;
};

export type RenderedLabel = { svg: string; widthMm: number; heightMm: number };

const esc = (s: string) =>
  s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);

/** Corta o texto para caber em `max` caracteres. */
function clip(s: string, max: number): string {
  const t = s.trim();
  return t.length <= max ? t : t.slice(0, Math.max(max - 1, 1)).trimEnd() + "…";
}

/**
 * As etiquetas são coladas nas coisas e duram anos: o QR aponta sempre para o site
 * de produção, mesmo quando são criadas num preview.
 */
export const LABEL_BASE_URL = "https://portospaceteam.pt";

/** URL que o QR de um código abre: `<base>/inventory/<código>`. */
export function labelUrl(baseUrl: string, kind: CodeKind, id: number): string {
  return `${baseUrl.replace(/\/$/, "")}/inventory/${formatCode(kind, id)}`;
}

export function renderLabelSvg(input: LabelInput): RenderedLabel {
  const tape = TAPES[input.tape ?? 12];
  if (!TAPES[input.tape ?? 12]) throw new InventoryError("A fita tem de ser de 12 ou 24 mm.");
  const band = tape.band;
  const useQr = input.qr !== false;
  const parts: string[] = [];
  let x = tape.quiet;

  if (useQr) {
    const qr = QRCode.create(input.qrText, { errorCorrectionLevel: "M" });
    const n = qr.modules.size;
    const side = band - tape.quiet * 2;
    const cell = side / n;
    let path = "";
    for (let y = 0; y < n; y++) {
      let run = -1;
      for (let xx = 0; xx <= n; xx++) {
        const dark = xx < n && qr.modules.get(xx, y) === 1;
        if (dark && run < 0) run = xx;
        if (!dark && run >= 0) {
          path += `M${(x + run * cell).toFixed(3)} ${(tape.quiet + y * cell).toFixed(3)}h${((xx - run) * cell).toFixed(3)}v${cell.toFixed(3)}h-${((xx - run) * cell).toFixed(3)}z`;
          run = -1;
        }
      }
    }
    parts.push(`<path d="${path}" fill="#000"/>`);
    x += side + tape.quiet * 2;
  }

  const title = clip(input.title, 24);
  const caption = clip(input.caption ?? "", 40);
  // largura estimada do texto, com folga: se faltar, a etiqueta sai cortada
  const titleW = title.length * tape.code * 0.62;
  const capW = [...caption].reduce((w, c) => w + (/[MWmw@%]/.test(c) ? 0.95 : /\p{Lu}/u.test(c) ? 0.74 : 0.6), 0) * tape.caption;
  const textW = Math.max(titleW, capW);
  const hasCaption = caption !== "";
  const titleY = hasCaption ? band / 2 - tape.caption * 0.1 : band / 2 + tape.code * 0.35;
  if (title) {
    parts.push(
      `<text x="${x.toFixed(3)}" y="${titleY.toFixed(3)}" font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="700" font-size="${tape.code}" fill="#000">${esc(title)}</text>`,
    );
  }
  if (hasCaption) {
    parts.push(
      `<text x="${x.toFixed(3)}" y="${(band / 2 + tape.caption * 1.15).toFixed(3)}" font-family="system-ui,Arial,sans-serif" font-size="${tape.caption}" fill="#000">${esc(caption)}</text>`,
    );
  }
  const width = Math.round((x + textW + tape.quiet * 2) * 100) / 100;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${band}mm" viewBox="0 0 ${width} ${band}" role="img" aria-label="${esc(input.title)}">` +
    `<rect width="${width}" height="${band}" fill="#fff"/>${parts.join("")}</svg>`;
  return { svg, widthMm: width, heightMm: band };
}

/** Etiqueta de um código do inventário (L/I/S/A). `caption` = texto curto (nome). */
export function renderCodeLabel(p: { kind: CodeKind; id: number; baseUrl: string; caption?: string; tape?: LabelTape }): RenderedLabel {
  return renderLabelSvg({
    qrText: labelUrl(p.baseUrl, p.kind, p.id),
    title: formatCode(p.kind, p.id),
    caption: p.caption,
    tape: p.tape,
  });
}
