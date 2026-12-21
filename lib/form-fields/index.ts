import { typeDef } from "./registry";
import type { FieldValue, FormFieldDTO } from "./types";

export * from "./types";
export * from "./system";
export { FIELD_TYPES, TYPE_LIST, typeDef } from "./registry";
export { DEFAULT_FIELDS } from "./defaults";

/** Limite do corpo de um pedido: os ficheiros viajam na server action (Vercel: 4,5 MB). */
export const MAX_TOTAL_FILE_BYTES = 4_200_000;

export { loc } from "./util";
/** Campos visíveis no formulário público, por ordem. */
export const activeFields = (fields: FormFieldDTO[]) =>
  fields.filter((f) => f.enabled).sort((a, b) => a.position - b.position);

/** Valida todos os campos pedidos. Devolve valores normalizados + mapa de erros (chave → código). */
export function validateFields(fields: FormFieldDTO[], values: Record<string, FieldValue>) {
  const out: Record<string, string> = {};
  const errors: Record<string, string> = {};
  for (const f of fields) {
    const r = typeDef(f).validate(f, values[f.key]);
    out[f.key] = r.value;
    if (r.error) errors[f.key] = r.error;
  }
  return { values: out, errors };
}
