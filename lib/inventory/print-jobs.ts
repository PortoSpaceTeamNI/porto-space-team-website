/**
 * Como uma etiqueta se guarda na fila `inv_print_job` (puro, testado).
 * Código do inventário: `code` = "A107", `caption` = texto pequeno.
 * Texto livre: `code` = "~" + conteúdo do QR ("~" sem QR), `caption` = linhas do texto.
 */
import { parseCode, formatCode } from "./codes";
import { InventoryError } from "./errors";
import { LABEL_BASE_URL, labelUrl } from "./labels";

const CUSTOM = "~";
/** Na fita, cada letra a mais gasta ~2 mm; é o mesmo corte da pré-visualização. */
const CAPTION_MAX = 40;

export type LabelRequest = { code: string; caption?: string } | { title: string; caption?: string; qrText?: string };
export type StoredLabel = { code: string; caption: string };
export type AgentLabel = { code: string; caption: string; url: string; text: string; qr: string };

const oneLine = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

export function storeLabel(l: LabelRequest): StoredLabel {
  if ("code" in l) {
    const c = parseCode(l.code);
    if (!c) throw new InventoryError(`Código não reconhecido: ${l.code.slice(0, 30)}`);
    return { code: formatCode(c.kind, c.id), caption: oneLine(l.caption).slice(0, CAPTION_MAX).trim() };
  }
  const text = [oneLine(l.title), oneLine(l.caption)].filter(Boolean).join("\n");
  const qr = (l.qrText ?? "").trim();
  if (!text && !qr) throw new InventoryError("A etiqueta precisa de texto ou de um QR.");
  return { code: CUSTOM + qr, caption: text };
}

export function agentLabel(s: StoredLabel): AgentLabel {
  if (s.code.startsWith(CUSTOM)) return { code: "", caption: "", url: "", text: s.caption, qr: s.code.slice(CUSTOM.length) };
  const c = parseCode(s.code);
  return { code: s.code, caption: s.caption, url: c ? labelUrl(LABEL_BASE_URL, c.kind, c.id) : s.code, text: "", qr: "" };
}

/** Nome da etiqueta na lista de pedidos. */
export function labelName(s: StoredLabel): string {
  if (s.code.startsWith(CUSTOM)) return s.caption.replace(/\n/g, " · ") || `QR: ${s.code.slice(1, 40)}`;
  return s.caption ? `${s.code} · ${s.caption}` : s.code;
}
