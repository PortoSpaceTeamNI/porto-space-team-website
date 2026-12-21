import { list } from "@vercel/blob";
import { env } from "@/lib/env";
import { requirePage } from "../../_lib/guard";
import { PageHeader } from "../../_components/page-header";
import { FilesManager } from "./manager";

export const dynamic = "force-dynamic";

const FOLDERS = ["", "sponsors", "projects", "competitions", "timeline", "team", "newsletter", "misc"];

export default async function FilesPage({ searchParams }: { searchParams: Promise<{ folder?: string; cursor?: string }> }) {
  await requirePage("files:manage");
  const sp = await searchParams;
  const folder = FOLDERS.includes(sp.folder ?? "") ? (sp.folder ?? "") : "";
  let result: Awaited<ReturnType<typeof list>> | null = null;
  let error: string | null = null;
  try {
    result = await list({
      prefix: folder ? `${folder}/` : undefined,
      limit: 60,
      cursor: sp.cursor,
      token: env().BLOB_READ_WRITE_TOKEN,
    });
  } catch {
    error = "Não foi possível ler o Blob. Verifica BLOB_READ_WRITE_TOKEN.";
  }
  return (
    <>
      <PageHeader title="Ficheiros" description="Imagens e PDFs públicos carregados no site. Apagar um ficheiro em uso parte a imagem onde aparece." />
      <FilesManager
        folders={FOLDERS}
        folder={folder}
        error={error}
        nextCursor={result?.hasMore ? (result.cursor ?? null) : null}
        files={(result?.blobs ?? []).filter((b) => !b.pathname.startsWith("applications/")).map((b) => ({
          url: b.url,
          pathname: b.pathname,
          size: b.size,
          uploadedAt: b.uploadedAt.toISOString(),
        }))}
      />
    </>
  );
}
