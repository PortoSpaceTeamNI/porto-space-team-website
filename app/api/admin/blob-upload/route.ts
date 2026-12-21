import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { can } from "@/lib/authz";
import { env } from "@/lib/env";
import { getSession } from "@/lib/session";

/** Upload direto do browser para o Blob (PDFs da newsletter; contorna o limite de 4.5 MB dos pedidos). */
export async function POST(request: Request) {
  let body: HandleUploadBody;
  try {
    body = (await request.json()) as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Pedido inválido" }, { status: 400 });
  }
  try {
    const json = await handleUpload({
      body,
      request,
      token: env().BLOB_READ_WRITE_TOKEN,
      onBeforeGenerateToken: async (pathname) => {
        const session = await getSession();
        if (!session || !can(session.role, "newsletter:manage")) throw new Error("Sem permissão");
        if (!pathname.startsWith("newsletter/")) throw new Error("Pasta inválida");
        return {
          allowedContentTypes: ["application/pdf"],
          maximumSizeInBytes: 25 * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erro" }, { status: 400 });
  }
}
