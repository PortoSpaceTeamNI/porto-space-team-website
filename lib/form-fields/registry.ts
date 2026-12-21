/**
 * REGISTO DOS TIPOS DE CAMPO do formulário de candidatura
 * ---------------------------------------------------------------------------
 * Tudo o que depende do TIPO de um campo (controlo público, validação, editor de
 * configuração no admin, apresentação da resposta, tratamento de ficheiros) está
 * definido num único ficheiro por tipo em ./types/<tipo>.tsx e registado AQUI.
 * Não há listas de campos escritas à mão no formulário, na validação, nos emails ou
 * no detalhe da candidatura: tudo é lido da tabela `form_field` (admin → Formulário).
 *
 * Campos (tabela form_field): key (único), type, label{pt,en}, help, placeholder,
 *   required, enabled, position, options[{value,label{pt,en}}] (select),
 *   fileKind + maxMb (ficheiros), system (campo de origem → coluna de `application`,
 *   ver ./system.ts; só isto os distingue dos campos extra, que guardam em application_answer).
 *
 * Como adicionar um tipo novo (ex.: "date"):
 *   1. criar lib/form-fields/types/date.tsx a exportar um `FieldTypeDef`
 *      (validate, Control, Answer, newConfig, normalizeConfig; Config/describe opcionais);
 *   2. importá-lo e acrescentá-lo a TYPE_LIST abaixo.
 *   Sem migração (a coluna `type` é texto) e sem tocar no formulário, nas actions ou no admin.
 */
import type { FieldTypeDef, FormFieldDTO } from "./types";
import { fileType } from "./types/file";
import { selectType } from "./types/select";
import { textType } from "./types/text";
import { textareaType } from "./types/textarea";
import { urlType } from "./types/url";

export const TYPE_LIST: FieldTypeDef[] = [textType, textareaType, selectType, urlType, fileType];

export const FIELD_TYPES: Record<string, FieldTypeDef> = Object.fromEntries(TYPE_LIST.map((t) => [t.type, t]));

/** Definição do tipo; um tipo desconhecido (removido do código) comporta-se como texto simples. */
export const typeDef = (f: Pick<FormFieldDTO, "type"> | string): FieldTypeDef =>
  FIELD_TYPES[typeof f === "string" ? f : f.type] ?? textType;
