import type { ComponentType, ReactNode } from "react";
import type { FormFieldOption, FormFileKind, Localized } from "@/db/schema";

/** Chave do tipo (coluna `form_field.type`, texto livre). Os tipos válidos vivem em registry.ts. */
export type FieldType = string;

/** Valor de um campo no cliente: texto/opção/ligação ou ficheiro. */
export type FieldValue = string | File | null | undefined;

/** Configuração específica do tipo (guardada nas colunas options/file_kind/max_mb). */
export type FieldConfig = {
  options: FormFieldOption[] | null;
  fileKind: FormFileKind | null;
  maxMb: number | null;
};

/** Campo serializável (vai do servidor/cache para o cliente). */
export type FormFieldDTO = FieldConfig & {
  id: string;
  key: string;
  type: FieldType;
  label: Localized;
  help: Localized | null;
  placeholder: Localized | null;
  required: boolean;
  position: number;
  enabled: boolean;
  /** Campo de origem: a chave mapeia para uma coluna de `application` (ver system.ts). */
  system: boolean;
};

export type ControlProps = {
  field: FormFieldDTO;
  locale: string;
  id: string;
  value: FieldValue;
  onChange: (v: FieldValue) => void;
  invalid?: boolean;
  /** Texto de marcador já resolvido (campo ou omissão da página) */
  placeholder?: string;
};

export type ConfigEditorProps = {
  config: FieldConfig;
  onChange: (patch: Partial<FieldConfig>) => void;
};

export type AnswerProps = {
  value: string | null;
  fileName: string | null;
  fileSize: number | null;
  /** URL autenticado (/admin/file/...) quando o tipo guarda ficheiro */
  fileUrl: string | null;
};

/**
 * Definição completa de um tipo de campo. Um tipo novo = um ficheiro em ./types/ + uma linha em registry.ts.
 */
export type FieldTypeDef = {
  type: FieldType;
  /** Nome no admin (PT) */
  label: string;
  /** true → guarda um ficheiro no Blob privado (passo "Ficheiros", enviado em FormData) */
  upload: boolean;
  /** true → ocupa a largura toda no formulário */
  wide?: boolean;
  /** Configuração inicial ao criar um campo deste tipo */
  newConfig: () => FieldConfig;
  /** Valida/normaliza a config recebida do admin. Lança Error com mensagem PT. */
  normalizeConfig: (c: FieldConfig) => FieldConfig;
  /**
   * Valida o valor (cliente E servidor). Devolve o valor normalizado (texto; para ficheiros, o nome)
   * e, se inválido, um código de apply.validation.* (ou um dos erros do tipo).
   */
  validate: (f: FormFieldDTO, v: FieldValue) => { value: string; error?: string };
  /** Só servidor, para ficheiros: verificação do conteúdo real. Devolve código de erro ou null. */
  validateUpload?: (f: FormFieldDTO, file: File) => Promise<string | null>;
  /** Texto guardado/mostrado para uma resposta (ex.: etiqueta da opção em vez do valor interno). */
  answerText?: (f: FormFieldDTO, value: string) => string;
  /** Linha extra de ajuda (formatos, limites…) */
  describe?: (f: FormFieldDTO, locale: string) => string;
  /** Controlo do formulário público */
  Control: ComponentType<ControlProps>;
  /** Opções específicas no editor do admin (opcional) */
  Config?: ComponentType<ConfigEditorProps>;
  /** Como a resposta aparece no detalhe da candidatura */
  Answer: ComponentType<AnswerProps>;
};

export type { ReactNode };
