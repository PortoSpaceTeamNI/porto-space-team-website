/** Tipos de patrocínio recomendados. `tier` controla o tamanho dos logótipos no site (1 = maior). */
export const SPONSOR_PRESETS = [
  { name: { pt: "Diamante", en: "Diamond" }, tier: 1 },
  { name: { pt: "Principal", en: "Main sponsor" }, tier: 1 },
  { name: { pt: "Ouro", en: "Gold" }, tier: 2 },
  { name: { pt: "Prata", en: "Silver" }, tier: 3 },
  { name: { pt: "Bronze", en: "Bronze" }, tier: 3 },
  { name: { pt: "Apoio institucional", en: "Institutional support" }, tier: 3 },
  { name: { pt: "Parceiro de media", en: "Media partner" }, tier: 4 },
] as const;

export const TIER_INFO = [
  { tier: 1, label: "Destaque máximo", hint: "Logótipos muito grandes, com descrição" },
  { tier: 2, label: "Grande", hint: "Logótipos grandes" },
  { tier: 3, label: "Médio", hint: "Logótipos de tamanho médio" },
  { tier: 4, label: "Pequeno", hint: "Muitos logótipos por linha" },
] as const;
