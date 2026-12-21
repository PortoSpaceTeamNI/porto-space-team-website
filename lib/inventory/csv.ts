/** CSV mínimo (RFC 4180): aspas, vírgulas e quebras de linha dentro de campos, BOM, CRLF. */

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let atFieldStart = true;
  const endField = () => {
    row.push(field);
    field = "";
    atFieldStart = true;
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
      continue;
    }
    if (c === '"' && atFieldStart) {
      inQuotes = true;
      atFieldStart = false;
    } else if (c === ",") endField();
    else if (c === "\n") endRow();
    else if (c === "\r") {
      if (src[i + 1] === "\n") i++;
      endRow();
    } else if (c === " " && atFieldStart) {
      // espaços à esquerda do campo são ignorados
    } else {
      field += c;
      atFieldStart = false;
    }
  }
  if (inQuotes) throw new Error("O CSV tem aspas por fechar.");
  if (field !== "" || row.length > 0) endRow();
  return rows;
}

function cell(v: string | number | null | undefined): string {
  const s = v == null ? "" : String(v);
  return /[",\r\n]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Linhas → texto CSV (com BOM, para o Excel abrir os acentos). */
export function toCsv(header: readonly string[], rows: readonly (readonly (string | number | null | undefined)[])[]): string {
  return "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
