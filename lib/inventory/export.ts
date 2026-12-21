import { toCsv } from "./csv";

/** Linha plana de stock/unidade para exportar (formato compatível com a importação). */
export type ExportRow = {
  name: string;
  kind: string;
  category: string;
  manufacturer: string;
  mpn: string;
  package: string;
  description: string;
  unit: string;
  quantity: string | number;
  location: string;
  owner: string;
  serial: string;
  status: string;
  lot: string;
  expiresOn: string;
  reserved: string | number;
  reservedFor: string;
  reservedNote: string;
};

export const EXPORT_HEADER = [
  "name", "kind", "category", "manufacturer", "mpn", "package", "description", "unit", "quantity",
  "location", "owner", "serial", "status", "lot", "expires_on", "reserved", "reserved_for", "reserved_note",
] as const;

/** O CSV exportado volta a poder ser importado. */
export function exportCsv(rows: readonly ExportRow[]): string {
  return toCsv(
    EXPORT_HEADER,
    rows.map((r) => [
      r.name, r.kind, r.category, r.manufacturer, r.mpn, r.package, r.description, r.unit, r.quantity,
      r.location, r.owner, r.serial, r.status, r.lot, r.expiresOn, r.reserved, r.reservedFor, r.reservedNote,
    ]),
  );
}
