import { Input } from "@/components/ui/input";
import type { FieldTypeDef, FieldValue, FormFieldDTO } from "../types";

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const str = (v: FieldValue) => (typeof v === "string" ? v.trim() : "");

export const noConfig = () => ({ options: null, fileKind: null, maxMb: null });

/** Texto de uma linha. Regras por `key` só existem para campos de origem (email/nome/curso). */
function validate(f: FormFieldDTO, raw: FieldValue) {
  let v = str(raw);
  if (f.key === "email") v = v.toLowerCase();
  if (!v) return f.required ? { value: "", error: "required" } : { value: "" };
  if (f.key === "email") {
    if (v.length > 200) return { value: v, error: "tooLong" };
    return EMAIL_RE.test(v) ? { value: v } : { value: v, error: "email" };
  }
  const max = f.key === "name" || f.key === "course" ? 120 : 300;
  if (v.length > max) return { value: v, error: "tooLong" };
  if ((f.key === "name" || f.key === "course") && v.length < 2) return { value: v, error: "required" };
  return { value: v };
}

export const textType: FieldTypeDef = {
  type: "text",
  label: "Texto curto",
  upload: false,
  newConfig: noConfig,
  normalizeConfig: noConfig,
  validate,
  Control: ({ field, id, value, onChange, invalid, placeholder }) => (
    <Input
      id={id}
      type={field.key === "email" ? "email" : "text"}
      autoComplete={field.key === "name" ? "name" : field.key === "email" ? "email" : undefined}
      value={typeof value === "string" ? value : ""}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      aria-invalid={invalid}
    />
  ),
  Answer: ({ value }) => <span className="break-words">{value}</span>,
};
