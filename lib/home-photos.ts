/** Valor de `url` que representa a foto original do site (`public/hero-team.png`). */
export const ORIGINAL_PHOTO = "original";
export const MAX_HOME_PHOTOS = 12;

/**
 * Foto do topo da home. `badge` é a etiqueta por cima da foto:
 * null → texto por omissão na foto original, sem etiqueta nas outras.
 */
export type HomePhoto = { url: string; badge: { pt: string; en: string } | null };
