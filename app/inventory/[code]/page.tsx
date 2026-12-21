import { notFound, redirect } from "next/navigation";
import { parseCode } from "@/lib/inventory/codes";

/**
 * Os QR das etiquetas apontam para /inventory/<código> (ex.: /inventory/A107).
 * Rotas fixas (items, locations, map…) têm prioridade; isto só apanha códigos.
 */
export default async function ShortCodeRedirect({ params }: { params: Promise<{ code: string }> }) {
  const raw = decodeURIComponent((await params).code);
  const c = parseCode(raw);
  if (!c) notFound();
  redirect(`/inventory/c/${c.kind}${c.id}`);
}
