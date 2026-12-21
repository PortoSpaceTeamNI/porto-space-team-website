import { pageGuard } from "../_components/part-b/guard";
import { PageHead } from "../_components/part-b/page-head";
import { ScanClient } from "../_components/scan/scan-client";

export const metadata = { title: "Ler etiqueta · Inventário" };

export default async function ScanPage() {
  await pageGuard("inventory:read");
  return (
    <>
      <PageHead eyebrow="Inventário" title="Ler etiqueta" description="Aponta a câmara a um QR de uma etiqueta e abre logo o artigo, sítio, lote ou unidade." />
      <ScanClient />
    </>
  );
}
