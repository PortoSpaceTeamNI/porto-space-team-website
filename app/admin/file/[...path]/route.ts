import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { can } from "@/lib/authz";
import { readPrivate } from "@/lib/storage";

export const dynamic = "force-dynamic";

/** Proxy autenticado para documentos privados (CV, carta). */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const session = await getSession();
  if (!session) return new NextResponse("Não autenticado", { status: 401 });
  const { path } = await params;
  let pathname: string;
  try {
    pathname = path.map(decodeURIComponent).join("/");
  } catch {
    return new NextResponse("Pedido inválido", { status: 400 });
  }
  // CVs/cartas: só quem pode ver candidaturas (files:manage NÃO chega — editores não veem dados pessoais).
  // Fichas de associado: só quem gere a equipa.
  const needed = pathname.startsWith("membership/") ? "team:write" : "applications:read";
  if (!can(session.role, needed)) return new NextResponse("Sem permissão", { status: 403 });
  if (!(pathname.startsWith("applications/") || pathname.startsWith("membership/")) || pathname.split("/").some((s) => s === ".." || s === "." || s === "")) {
    return new NextResponse("Pedido inválido", { status: 400 });
  }

  try {
    const result = await readPrivate(pathname);
    if (!result || result.statusCode !== 200 || !result.stream) {
      return new NextResponse("Não encontrado", { status: 404 });
    }
    const name = pathname.split("/").pop() ?? "documento";
    return new NextResponse(result.stream, {
      headers: {
        "Content-Type": result.blob.contentType || "application/octet-stream",
        "Content-Disposition": `inline; filename="${name.replace(/"/g, "")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    console.error("[admin/file]", e);
    return new NextResponse("Erro ao ler o ficheiro", { status: 500 });
  }
}
