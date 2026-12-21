import { updateTag } from "next/cache";
import type { TAGS } from "@/lib/data";

/**
 * Chamar no fim de cada server action do admin que altere conteúdo público.
 * `updateTag` expira a cache de imediato, para o site mostrar a alteração
 * sem redeploy (resolve "revalidar departamentos sem dar redeploy").
 */
export function refresh(...tags: (typeof TAGS)[keyof typeof TAGS][]) {
  for (const t of tags) updateTag(t);
}
