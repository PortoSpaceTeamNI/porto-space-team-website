/** Categorias dos marcos da história (chave guardada na BD; rótulos no namespace about e no admin). */
export const TIMELINE_TAGS = ["competition", "launch", "team", "partnership", "award", "milestone"] as const;
export type TimelineTag = (typeof TIMELINE_TAGS)[number];

export const TIMELINE_TAG_LABELS_PT: Record<TimelineTag, string> = {
  competition: "Competição",
  launch: "Lançamento",
  team: "Equipa",
  partnership: "Parceria",
  award: "Prémio",
  milestone: "Marco",
};

export const isTimelineTag = (v: string | null | undefined): v is TimelineTag => !!v && (TIMELINE_TAGS as readonly string[]).includes(v);
