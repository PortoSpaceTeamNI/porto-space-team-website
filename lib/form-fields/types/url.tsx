import { Input } from "@/components/ui/input";
import type { FieldTypeDef } from "../types";
import { noConfig, str } from "./text";

const href = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`);

function urlOk(v: string) {
  try {
    return new URL(href(v)).hostname.includes(".");
  } catch {
    return false;
  }
}

/** Ligação (LinkedIn, GitHub, YouTube, Drive…). Alternativa segura a enviar vídeos grandes. */
export const urlType: FieldTypeDef = {
  type: "url",
  label: "Ligação (URL)",
  upload: false,
  newConfig: noConfig,
  normalizeConfig: noConfig,
  validate: (f, raw) => {
    const v = str(raw);
    if (!v) return f.required ? { value: "", error: "required" } : { value: "" };
    if (v.length > 300) return { value: v, error: "tooLong" };
    return urlOk(v) ? { value: v } : { value: v, error: "url" };
  },
  Control: ({ id, value, onChange, invalid, placeholder }) => (
    <Input id={id} inputMode="url" autoComplete="url" value={typeof value === "string" ? value : ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} aria-invalid={invalid} />
  ),
  Answer: ({ value }) =>
    value ? (
      <a href={href(value)} target="_blank" rel="noreferrer noopener" className="break-all underline underline-offset-2">
        {value}
      </a>
    ) : null,
};
