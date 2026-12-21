import { ImportClient } from "../_components/import/import-client";
import { pageGuard } from "../_components/part-b/guard";
import { PageHead } from "../_components/part-b/page-head";

export const metadata = { title: "Importar e exportar · Inventário" };

export default async function ImportPage() {
  await pageGuard("inventory:admin");
  return (
    <>
      <PageHead eyebrow="Inventário" title="Importar e exportar" description="Passa o inventário de e para folhas de cálculo (CSV)." />
      <ImportClient />
    </>
  );
}
