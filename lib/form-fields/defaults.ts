import type { Localized } from "@/db/schema";
import type { FormFieldDTO } from "./types";

/** Usado se a tabela estiver vazia/inacessível (antes da migração): igual ao formulário original. */
const L = (pt: string, en: string): Localized => ({ pt, en });
const base = { help: null, placeholder: null, options: null, fileKind: null, maxMb: null, enabled: true, system: true } as const;

export const DEFAULT_FIELDS: FormFieldDTO[] = [
  { ...base, id: "d-name", key: "name", type: "text", label: L("Nome completo", "Full name"), required: true, position: 1 },
  {
    ...base,
    id: "d-email",
    key: "email",
    type: "text",
    label: L("Email", "Email"),
    help: L("Podes usar o email institucional (@up.pt) ou pessoal.", "You can use your university (@up.pt) or personal email."),
    required: true,
    position: 2,
  },
  { ...base, id: "d-course", key: "course", type: "text", label: L("Curso", "Degree / course"), required: true, position: 3 },
  {
    ...base,
    id: "d-year",
    key: "yearOfStudy",
    type: "select",
    label: L("Ano", "Year"),
    placeholder: L("Seleciona", "Select"),
    required: true,
    position: 4,
    options: (
      [
        ["1", "1.º ano", "1st year"],
        ["2", "2.º ano", "2nd year"],
        ["3", "3.º ano", "3rd year"],
        ["4", "4.º ano", "4th year"],
        ["5", "5.º ano", "5th year"],
        ["phd", "Doutoramento", "PhD"],
        ["other", "Outro", "Other"],
      ] as const
    ).map(([value, pt, en]) => ({ value, label: L(pt, en) })),
  },
  { ...base, id: "d-linkedin", key: "linkedin", type: "url", label: L("LinkedIn", "LinkedIn"), required: false, position: 5 },
  { ...base, id: "d-github", key: "github", type: "url", label: L("GitHub", "GitHub"), required: false, position: 6 },
  {
    ...base,
    id: "d-experience",
    key: "experience",
    type: "textarea",
    label: L("Experiência relevante", "Relevant experience"),
    placeholder: L("Projetos, competições, estágios, tecnologias que dominas…", "Projects, competitions, internships, technologies you know…"),
    required: false,
    position: 7,
  },
  { ...base, id: "d-cv", key: "cv", type: "file", label: L("Curriculum Vitae", "Curriculum Vitae"), required: true, fileKind: "doc", maxMb: 4, position: 8 },
  { ...base, id: "d-letter", key: "letter", type: "file", label: L("Carta de motivação", "Cover letter"), required: true, fileKind: "doc", maxMb: 4, position: 9 },
];
