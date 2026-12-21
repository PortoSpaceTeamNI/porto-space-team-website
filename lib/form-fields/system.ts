/**
 * Campos de origem (system): a chave mapeia para uma coluna de `application`, para o resto do
 * sistema (emails, entrevistas, exportações) continuar a funcionar. A ÚNICA diferença para os
 * campos extra é a flag `system`; o formulário trata-os de forma igual.
 */
export const SYSTEM_COLUMNS = {
  name: "name",
  email: "email",
  course: "course",
  yearOfStudy: "yearOfStudy",
  linkedin: "linkedin",
  github: "github",
  experience: "experience",
  cv: "cvPath",
  letter: "letterPath",
} as const;

/** Não se podem desativar, tornar opcionais, apagar nem mudar de tipo. */
export const LOCKED_KEYS: readonly string[] = ["name", "email"];

/** Chaves que o formulário/FormData usa e não podem ser usadas em campos novos. */
export const RESERVED_KEYS = ["choices", "locale", "consent", "website", "id", "ref", "notes"];

export const FIELD_KEY_RE = /^[a-z][a-zA-Z0-9]{1,39}$/;
