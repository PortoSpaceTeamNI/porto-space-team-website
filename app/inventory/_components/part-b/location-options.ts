import type { InvLocation } from "@/db/schema";
import { pathLabel } from "@/lib/inventory/tree";
import type { PickerOption } from "./picker";

/** Sítios como opções do seletor: caminho completo e código L<id>. */
export function locationOptions(locs: readonly Pick<InvLocation, "id" | "parentId" | "name">[], exclude?: ReadonlySet<number>): PickerOption[] {
  return locs
    .filter((l) => !exclude?.has(l.id))
    .map((l) => ({ value: String(l.id), label: pathLabel(locs, l.id), hint: `L${l.id}` }))
    .sort((a, b) => a.label.localeCompare(b.label, "pt"));
}
