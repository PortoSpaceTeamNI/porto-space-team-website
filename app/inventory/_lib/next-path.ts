/** Só aceita destinos dentro de /inventory (evita redirecionamentos abertos). */
export function safeInventoryPath(next: string | null | undefined): string {
  if (!next) return "/inventory";
  if (!next.startsWith("/inventory") || next.startsWith("//") || next.includes("\\")) return "/inventory";
  const rest = next.slice("/inventory".length);
  if (rest !== "" && !/^[/?#]/.test(rest)) return "/inventory";
  return next;
}
