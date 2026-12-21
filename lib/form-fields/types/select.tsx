import { OptionsEditor } from "@/components/form-fields/controls";
import type { FieldTypeDef } from "../types";
import { loc } from "../util";
import { str } from "./text";

const VALUE_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/i;

export const selectType: FieldTypeDef = {
  type: "select",
  label: "Escolha (lista)",
  upload: false,
  newConfig: () => ({ options: [{ value: "a", label: { pt: "Opção A", en: "Option A" } }], fileKind: null, maxMb: null }),
  normalizeConfig: (c) => {
    const options = (c.options ?? []).map((o) => ({ value: o.value.trim(), label: { pt: o.label.pt.trim(), en: o.label.en.trim() } }));
    if (options.length < 1) throw new Error("Acrescenta pelo menos uma opção.");
    if (options.length > 40) throw new Error("Máximo de 40 opções.");
    for (const o of options) {
      if (!VALUE_RE.test(o.value)) throw new Error(`Valor de opção inválido: «${o.value}» (letras, números, - e _).`);
      if (!o.label.pt || !o.label.en) throw new Error(`Preenche a etiqueta em PT e EN da opção «${o.value}».`);
    }
    if (new Set(options.map((o) => o.value)).size !== options.length) throw new Error("Há valores de opção repetidos.");
    return { options, fileKind: null, maxMb: null };
  },
  validate: (f, raw) => {
    const v = str(raw);
    if (!v) return f.required ? { value: "", error: "required" } : { value: "" };
    return f.options?.some((o) => o.value === v) ? { value: v } : { value: v, error: "invalidOption" };
  },
  answerText: (f, v) => loc(f.options?.find((o) => o.value === v)?.label, "pt") || v,
  Control: ({ field, locale, id, value, onChange, invalid, placeholder }) => (
    <select
      id={id}
      value={typeof value === "string" ? value : ""}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={invalid}
      className="dark:bg-input/30 border-input focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:border-destructive h-10 w-full rounded-xl border bg-transparent px-3 text-sm outline-none focus-visible:ring-1"
    >
      <option value="" disabled>
        {placeholder}
      </option>
      {(field.options ?? []).map((o) => (
        <option key={o.value} value={o.value}>
          {loc(o.label, locale)}
        </option>
      ))}
    </select>
  ),
  Config: ({ config, onChange }) => <OptionsEditor value={config.options ?? []} onChange={(options) => onChange({ options })} />,
  Answer: ({ value }) => <span>{value}</span>,
};
