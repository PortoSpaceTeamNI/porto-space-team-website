"use server";

import { eq, max } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { TAGS } from "@/lib/data";
import { FIELD_KEY_RE, FIELD_TYPES, LOCKED_KEYS, RESERVED_KEYS, typeDef } from "@/lib/form-fields";
import { refresh } from "@/lib/refresh";
import { guarded, idSchema, loc, locOpt } from "../_lib/action";

const bad = (message: string) => new z.ZodError([{ code: "custom", path: [], message }]);

/** Texto opcional bilingue: vazio nos dois → null. */
const optLoc = locOpt.nullable().optional().transform((v) => (v && (v.pt || v.en) ? v : null));

const optionSchema = z.object({
  value: z.string(),
  label: z.object({ pt: z.string(), en: z.string() }),
});

const input = z.object({
  id: idSchema.optional(),
  key: z.string().trim().optional(),
  type: z.string().refine((t) => t in FIELD_TYPES, "Tipo de campo inválido"),
  label: loc,
  help: optLoc,
  placeholder: optLoc,
  required: z.boolean(),
  options: z.array(optionSchema).nullable().optional(),
  fileKind: z.enum(["doc", "pdf", "image"]).nullable().optional(),
  maxMb: z.number().nullable().optional(),
});
export type FormFieldInput = z.input<typeof input>;

export async function saveFormField(data: FormFieldInput) {
  return guarded("form:manage", async () => {
    const v = input.parse(data);
    const def = typeDef(v.type);
    let config;
    try {
      config = def.normalizeConfig({ options: v.options ?? null, fileKind: v.fileKind ?? null, maxMb: v.maxMb ?? null });
    } catch (e) {
      throw bad(e instanceof Error ? e.message : "Configuração inválida");
    }
    const common = { label: v.label, help: v.help, placeholder: v.placeholder, required: v.required, ...config };

    if (v.id) {
      const [cur] = await db.select().from(schema.formField).where(eq(schema.formField.id, v.id)).limit(1);
      if (!cur) throw bad("Campo não encontrado. Recarrega a página.");
      // chave e tipo são imutáveis (as respostas guardadas dependem deles)
      if (cur.type !== v.type) throw bad("Não é possível mudar o tipo de um campo existente. Cria um novo.");
      if (LOCKED_KEYS.includes(cur.key) && !v.required) throw bad("Este campo tem de ser obrigatório.");
      await db.update(schema.formField).set(common).where(eq(schema.formField.id, v.id));
    } else {
      const key = v.key ?? "";
      if (!FIELD_KEY_RE.test(key)) throw bad("Identificador inválido: usa letras e números, começa por letra (2 a 40 caracteres).");
      if (RESERVED_KEYS.includes(key)) throw bad("Este identificador é reservado.");
      const [{ m }] = await db.select({ m: max(schema.formField.position) }).from(schema.formField);
      await db.insert(schema.formField).values({ ...common, key, type: v.type, system: false, enabled: true, position: (m ?? 0) + 1 });
    }
    refresh(TAGS.formFields);
  });
}

export async function setFormFieldFlag(id: string, flag: "enabled" | "required", value: boolean) {
  return guarded("form:manage", async () => {
    idSchema.parse(id);
    const [cur] = await db.select().from(schema.formField).where(eq(schema.formField.id, id)).limit(1);
    if (!cur) throw bad("Campo não encontrado. Recarrega a página.");
    if (LOCKED_KEYS.includes(cur.key) && !value) throw bad("O nome e o email são sempre obrigatórios.");
    await db
      .update(schema.formField)
      .set(flag === "enabled" ? { enabled: value } : { required: value })
      .where(eq(schema.formField.id, id));
    refresh(TAGS.formFields);
  });
}

const reorderIds = z.array(idSchema).max(200).refine((a) => new Set(a).size === a.length, "Lista com itens repetidos");

/** Grava a nova ordem (lista completa de ids). */
export async function reorderFormFields(ids: string[]) {
  return guarded("form:manage", async () => {
    const list = reorderIds.parse(ids);
    const rows = await db.select({ id: schema.formField.id }).from(schema.formField);
    if (rows.length !== list.length || rows.some((r) => !list.includes(r.id))) throw bad("A lista mudou. Recarrega a página.");
    await Promise.all(list.map((id, i) => db.update(schema.formField).set({ position: i + 1 }).where(eq(schema.formField.id, id))));
    refresh(TAGS.formFields);
  });
}

/**
 * Apaga um campo extra. As respostas já recebidas NÃO são apagadas (ficam na candidatura com a
 * etiqueta da altura): é a opção mais segura. Campos de origem não se apagam; desativam-se.
 */
export async function deleteFormField(id: string) {
  return guarded("form:manage", async () => {
    idSchema.parse(id);
    const [cur] = await db.select().from(schema.formField).where(eq(schema.formField.id, id)).limit(1);
    if (!cur) return;
    if (cur.system) throw bad("Os campos de origem não se apagam. Desativa-o em vez disso.");
    await db.delete(schema.formField).where(eq(schema.formField.id, id));
    refresh(TAGS.formFields);
  });
}
