import { asc, inArray } from "drizzle-orm";
import QRCode from "qrcode";
import { z } from "zod";
import { db, schema } from "@/db";
import { siteUrl } from "@/lib/env";
import { requirePage } from "../../../_lib/guard";
import { PageHeader } from "../../../_components/page-header";
import { PrintButton } from "./print-button";

export const dynamic = "force-dynamic";
export const metadata = { title: "Etiquetas do inventário" };

export default async function LabelsPage({ searchParams }: { searchParams: Promise<{ ids?: string; print?: string }> }) {
  await requirePage("inventory:read");
  const sp = await searchParams;
  const ids = (sp.ids ?? "").split(",").map((s) => s.trim()).filter((s) => z.string().uuid().safeParse(s).success).slice(0, 200);
  const items = ids.length
    ? await db.select({ code: schema.inventoryItem.code, name: schema.inventoryItem.name }).from(schema.inventoryItem).where(inArray(schema.inventoryItem.id, ids)).orderBy(asc(schema.inventoryItem.code))
    : [];
  const base = siteUrl();
  const labels = await Promise.all(
    items.map(async (i) => ({
      ...i,
      svg: await QRCode.toString(`${base}/admin/inventory?item=${i.code}`, { type: "svg", margin: 0, errorCorrectionLevel: "M" }),
    })),
  );
  return (
    <>
      <style>{`@media print{body *{visibility:hidden}.labels-sheet,.labels-sheet *{visibility:visible}.labels-sheet{position:absolute;left:0;top:0;width:100%}.no-print{display:none!important}@page{margin:10mm}}`}</style>
      <div className="no-print">
        <PageHeader title="Etiquetas" description={`${labels.length} etiqueta(s). O QR abre o item no inventário.`} actions={labels.length ? <PrintButton auto={sp.print === "1"} /> : undefined} />
        {labels.length === 0 && <p className="text-sm text-muted-foreground">Nenhum item selecionado. Seleciona itens no inventário e escolhe “Imprimir etiquetas”.</p>}
      </div>
      <div className="labels-sheet grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {labels.map((l) => (
          <div key={l.code} className="flex break-inside-avoid flex-col items-center gap-2 rounded-lg border border-neutral-300 bg-white p-3 text-center text-black">
            <div className="size-28 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: l.svg }} />
            <p className="font-mono text-sm font-bold">{l.code}</p>
            <p className="line-clamp-2 text-xs leading-tight">{l.name}</p>
          </div>
        ))}
      </div>
    </>
  );
}
