import { Textarea } from "@/components/ui/textarea";
import type { FieldTypeDef } from "../types";
import { noConfig, str } from "./text";

export const textareaType: FieldTypeDef = {
  type: "textarea",
  label: "Texto longo",
  upload: false,
  wide: true,
  newConfig: noConfig,
  normalizeConfig: noConfig,
  validate: (f, raw) => {
    const v = str(raw);
    if (!v) return f.required ? { value: "", error: "required" } : { value: "" };
    return v.length > 2000 ? { value: v, error: "tooLong" } : { value: v };
  },
  Control: ({ id, value, onChange, invalid, placeholder }) => (
    <Textarea id={id} rows={5} value={typeof value === "string" ? value : ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} />
  ),
  Answer: ({ value }) => <p className="whitespace-pre-wrap break-words">{value}</p>,
};
