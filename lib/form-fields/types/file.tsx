import { FileConfigEditor, FileControl } from "@/components/form-fields/controls";
import type { FormFileKind } from "@/db/schema";
import type { FieldTypeDef, FormFieldDTO } from "../types";

/**
 * Os ficheiros seguem no pedido da server action (corpo máx. 5 MB; o Vercel limita a 4,5 MB):
 * 4 MB por ficheiro e 4,2 MB no total (MAX_TOTAL_FILE_BYTES). Vídeos/ficheiros grandes → tipo "url".
 */
export const MAX_FIELD_MB = 4;

export const FILE_KINDS: Record<FormFileKind, { label: string; exts: string[]; mimes: string[] }> = {
  doc: {
    label: "Documento (PDF, DOC, DOCX)",
    exts: ["pdf", "doc", "docx"],
    mimes: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  },
  pdf: { label: "Apenas PDF", exts: ["pdf"], mimes: ["application/pdf"] },
  image: { label: "Imagem (JPG, PNG, WEBP)", exts: ["jpg", "jpeg", "png", "webp"], mimes: ["image/jpeg", "image/png", "image/webp"] },
};

const kindOf = (f: Pick<FormFieldDTO, "fileKind">): FormFileKind => (f.fileKind && f.fileKind in FILE_KINDS ? f.fileKind : "doc");
export const maxMbOf = (f: Pick<FormFieldDTO, "maxMb">) => Math.min(Math.max(f.maxMb ?? MAX_FIELD_MB, 1), MAX_FIELD_MB);
const extOf = (n: string) => n.split(".").pop()?.toLowerCase() ?? "";

/** Confirma o conteúdo real (assinatura), não só o nome/MIME declarados. */
async function looksRight(file: File, ext: string) {
  const h = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (...b: number[]) => b.every((x, i) => h[i] === x);
  switch (ext) {
    case "pdf":
      return starts(0x25, 0x50, 0x44, 0x46);
    case "docx":
      return starts(0x50, 0x4b);
    case "doc":
      return starts(0xd0, 0xcf, 0x11, 0xe0);
    case "jpg":
    case "jpeg":
      return starts(0xff, 0xd8, 0xff);
    case "png":
      return starts(0x89, 0x50, 0x4e, 0x47);
    case "webp":
      return starts(0x52, 0x49, 0x46, 0x46) && h[8] === 0x57 && h[9] === 0x45 && h[10] === 0x42 && h[11] === 0x50;
    default:
      return false;
  }
}

export const fileType: FieldTypeDef = {
  type: "file",
  label: "Ficheiro",
  upload: true,
  wide: true,
  newConfig: () => ({ options: null, fileKind: "doc", maxMb: MAX_FIELD_MB }),
  normalizeConfig: (c) => {
    const fileKind = c.fileKind && c.fileKind in FILE_KINDS ? c.fileKind : null;
    if (!fileKind) throw new Error("Escolhe o tipo de ficheiro.");
    const maxMb = Math.round(c.maxMb ?? 0);
    if (!(maxMb >= 1 && maxMb <= MAX_FIELD_MB)) throw new Error(`O tamanho máximo tem de estar entre 1 e ${MAX_FIELD_MB} MB.`);
    return { options: null, fileKind, maxMb };
  },
  validate: (f, v) => {
    if (!(v instanceof File) || v.size === 0) return f.required ? { value: "", error: "fileRequired" } : { value: "" };
    const k = kindOf(f);
    if (!FILE_KINDS[k].exts.includes(extOf(v.name))) return { value: v.name, error: `fileType_${k}` };
    if (v.size > maxMbOf(f) * 1024 * 1024) return { value: v.name, error: "fileSize" };
    return { value: v.name };
  },
  validateUpload: async (f, file) => {
    const k = kindOf(f);
    if (file.type && file.type !== "application/octet-stream" && !FILE_KINDS[k].mimes.includes(file.type)) return `fileType_${k}`;
    return (await looksRight(file, extOf(file.name))) ? null : `fileType_${k}`;
  },
  describe: (f) => `${FILE_KINDS[kindOf(f)].exts.map((e) => e.toUpperCase()).join(", ")} · ${maxMbOf(f)} MB`,
  Control: ({ field, id, value, onChange, invalid }) => (
    <FileControl
      id={id}
      invalid={invalid}
      accept={[...FILE_KINDS[kindOf(field)].exts.map((e) => `.${e}`), ...FILE_KINDS[kindOf(field)].mimes].join(",")}
      file={value instanceof File ? value : null}
      onFile={onChange}
    />
  ),
  Config: ({ config, onChange }) => (
    <FileConfigEditor
      kinds={FILE_KINDS}
      fileKind={config.fileKind ?? "doc"}
      maxMb={config.maxMb ?? MAX_FIELD_MB}
      maxAllowed={MAX_FIELD_MB}
      onChange={onChange}
    />
  ),
  Answer: ({ fileName, fileSize, fileUrl }) =>
    fileUrl ? (
      <a href={fileUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2">
        {fileName ?? "Ficheiro"}
        {fileSize ? ` (${(fileSize / 1024 / 1024).toFixed(1)} MB)` : ""}
      </a>
    ) : (
      <span className="text-muted-foreground">{fileName ?? "—"}</span>
    ),
};
